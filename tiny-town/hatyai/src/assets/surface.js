// ---- roads, pavements, water and open ground, as they look from the driver's seat ----
// Every dot of a road knows where on that road it lies (the attribute rd): x how far from the middle (+ right, - left),
// y how far along, z how far it is to the nearest crossing (negative inside one), w what it is (KIND) plus half the
// width of the asphalt. Lines, zebra crossings, painted kerbs, tyre marks, patches and joints are worked out from that
// on the graphics card: sharp from close up, and fading into the right grey far away. Nothing is drawn as a raised box.
const KIND = { soi: 0, street: 1, oneway: 2, divided: 3, tar: 4, water: 5, pave: 6, gutter: 7, plain: 8, median: 9, court: 10, track: 11, zebra: 16 }
const TONE = { asphalt: 0x74767a, tar: 0x7d7d7d, concrete: 0xa7a39a, pave: 0xb3aca0, gutter: 0x9f988a, water: 0x3f7f78, shallow: 0x5b8f80, bank: 0xb39f7c, coping: 0xb5ac99, ballast: 0x857b6e }
// how far the water of a canal lies below the street, where it is only painted (on the slopes)
const DEEP = '0.028'
// where it is really dug out (scene.js, water.js): the height of its surface and of its bottom, and what they see of a
// thing under water: the deeper, the more of it is lost in the murk
const LEVEL = -0.06,
  BED = -0.13,
  MURK = 'vec3(0.05, 0.066, 0.036)',
  // (how fast: 62 seen from above; much less for whoever is down there with them)
  murky = { value: 62 },
  SUNK = `
  uniform float uMurky;
  float sunk(float y) { return 1.0 - exp(-uMurky * max(0.0, ${LEVEL.toFixed(4)} - y)); }`,
  // (for the drive, once `drowned` is known: the sun falls on the water, a little of it goes in, and shadows lie on it. at:
  // the place, how: how much of it is under water)
  WET = (at, how) => `
        #ifdef LIT
        if (uMurky > 30.0) {
          vec3 below = ${at} - cameraPosition;
          aside = (clamp((${(LEVEL - 0.006).toFixed(4)} - cameraPosition.y) / min(below.y, -0.0001), 0.0, 1.0) - 1.0) * below * ${how};
          veil = mix(veil, 0.6, ${how});
        }
        #endif`,
  // the height of a place, as sunk() takes it: a street that goes down under the railway lies as low as a canal, and is dry
  DRY = `
  float dry(vec3 p) {${(town.underpasses || [])
    .filter((u) => u.rows.some((r) => r[4] > 0.05))
    .map(({ rows }) => {
      const [x, z] = [0, 1].map((k) => rows.flatMap((r) => [r[k], r[k + 2]])),
        n = (v) => v.toFixed(3)
      return `\n    if (p.x > ${n(Math.min(...x) - 0.02)} && p.x < ${n(Math.max(...x) + 0.02)} && p.z > ${n(Math.min(...z) - 0.02)} && p.z < ${n(Math.max(...z) + 0.02)}) return max(p.y, 0.0);`
    })
    .join('')}
    return p.y;
  }`
// how much of a dot of width w lies in what the pattern paints (so that thin lines fade instead of flickering)
const COVER = `
  float band(float x, float a, float b, float w) { return clamp((min(x + w * 0.5, b) - max(x - w * 0.5, a)) / w, 0.0, 1.0); }
  float upTo(float x, float period, float on) { return floor(x / period) * on + min(fract(x / period) * period, on); }
  float beat(float x, float period, float on, float w) { return clamp((upTo(x + w * 0.5, period, on) - upTo(x - w * 0.5, period, on)) / w, 0.0, 1.0); }
  float toss(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }`
// The same for whoever drives there: made of real stuff (stuff.js). Stones in the asphalt, worn smooth and dark with oil
// where the wheels run, cracks, repairs, covers of the sewers; a kerb with a face and a top; tiles that are not all level
const STREET_LOOK = `
          vec2 q1 = dFdx(P), q2 = dFdy(P), across = vec2(dFdx(x) * q2.y - dFdy(x) * q1.y, dFdy(x) * q1.x - dFdx(x) * q2.x) * sign(q1.x * q2.y - q1.y * q2.x);
          across /= max(length(across), 1e-9);
          vec2 along = vec2(-across.y, across.x);
          vec4 net = texture(uStuff, vec3((P - floor(cameraPosition.xz)) * 5.0, ${STUFF.cracks}.0));
          net.xy = net.xy * 2.0 - 1.0;
          c *= 0.93 + 0.14 * big;
          if (kind < 4.5) {
            bool slabs = kind < 0.5;
            float old = smoothstep(0.5, 0.66, g1.g * 0.6 + g2.b * 0.4);
            vec4 s = slabs ? flatStuff(P, ${STUFF.concrete}.0, 25.0, 0.5) : flatStuff(P, ${STUFF.asphalt}.0, 25.0, 0.484);
            // repairs: a rectangle of new, darker asphalt here and there, its edge sealed with tar
            vec2 slab = vec2(floor(n / 0.23), floor(x / max(wide, 0.05)));
            float luck = toss(slab + 3.1), a0 = 0.03 + 0.05 * toss(slab + 7.7), b0 = 0.08 + 0.3 * toss(slab + 1.3), l0 = 0.06 + 0.07 * toss(slab + 5.9);
            vec2 at = vec2(fract(n / 0.23) * 0.23 - a0, (fract(x / max(wide, 0.05)) - b0) * max(wide, 0.05)), size = vec2(l0, max(wide, 0.05) * 0.5);
            float into = min(min(at.x, size.x - at.x), min(at.y, size.y - at.y)), wp = max(wx, wn);
            float patchy = luck < 0.12 ? band(into, 0.0, 1.0, wp) : 0.0, seam = luck < 0.12 ? band(into, -0.0004, 0.0007, wp) : 0.0;
            s.z = mix(s.z, s.z * 0.62 + 0.04, patchy);
            // cracks where it is old
            float torn = (slabs ? 0.6 : 0.62) * old * (1.0 - patchy);
            s.z *= mix(1.0, min(net.z / 0.42, 1.0), torn);
            s.xy += net.xy * torn * 0.7;
            gloss = slabs ? 0.2 : 0.26;
            if (!slabs) {
              // the lanes: polished where the wheels run, dark with drops of oil between
              float lane = side - wide * 0.5, run = exp(-pow(abs(lane) - 0.026, 2.0) / 0.00009), oil = exp(-lane * lane / 0.00007) * smoothstep(0.25, 0.7, g2.a * 0.7 + s.w * 0.6);
              s.z *= 1.0 + 0.07 * run - 0.2 * oil;
              s.xy *= 1.0 - 0.4 * run;
              gloss += 0.12 * run + 0.1 * oil;
            } else {
              // each slab a little different from the next, tar in the joints
              vec2 id = floor(vec2(n + 9.0, court ? x + 9.0 : x + 40.0 * 0.15) / 0.15);
              s.z *= 0.93 + 0.14 * toss(id);
              float joint = min(beat(n + 9.0, 0.15, 0.0009, wn) + (court ? beat(x + 9.0, 0.15, 0.0009, wx) : band(x, -0.0005, 0.0005, wx)), 1.0);
              s.z *= 1.0 - 0.6 * joint;
            }
            c *= s.z;
            c *= 1.0 - 0.55 * seam;
            gloss += 0.2 * seam;
            // the cover of a sewer: cast iron, with a pattern
            vec2 pit = vec2(floor(n / 0.9), 1.0);
            float where = (0.2 + 0.6 * toss(pit + 2.7)) * 0.9, inside = length(vec2(fract(n / 0.9) * 0.9 - where, x - wide * (toss(pit + 6.1) - 0.5)));
            if (inside < 0.012 && !court && wide > 0.05) {
              float lid = 1.0 - smoothstep(0.0092, 0.0092 + wp, inside), rim = band(inside, 0.0088, 0.0099, wp), knobs = beat(n, 0.0022, 0.0009, wn) * beat(x + 1.0, 0.0022, 0.0009, wx);
              c = mix(c, vec3(0.085, 0.078, 0.07) * (0.7 + 0.6 * s.w + 0.9 * knobs), lid);
              c *= 1.0 - 0.6 * rim;
              gloss = mix(gloss, 0.5, lid);
              sheen = mix(sheen, 0.2, lid);
            }
            // dust and sand gather along the edge
            float dust = smoothstep(wide - 0.05, wide, side) * (0.25 + 0.5 * smoothstep(0.3, 0.8, g2.r * 0.6 + g1.a * 0.4)) * (1.0 - s.w * 0.7);
            if (!court && gap < 50.0) c = mix(c, vec3(0.3, 0.255, 0.19), 0.5 * dust);
            if (court) {
              // The forecourt of a petrol station (gap: the half sizes of its roof): darker where the cars stand and drip,
              // and bright at night, under the lamps
              vec2 out_ = max(abs(vec2(x, n)) - vec2(floor(gap + 0.0005) * 0.001, fract(gap + 0.0005)), 0.0);
              float far = length(out_), oil = (1.0 - smoothstep(0.0, 0.05, far)) * smoothstep(0.46, 0.7, g2.r * 0.6 + g2.a * 0.4);
              c *= 1.0 - 0.3 * oil;
              gloss += 0.2 * oil;
              lamps = c * vec3(1.0, 0.97, 0.9) * uDusk * 0.62 * (1.0 - smoothstep(0.0, 0.34, far));
            }
            float white = 0.0, yellow = 0.0;
            if (!slabs && kind < 3.5) {
              float mouth = zebra ? 0.125 : 0.02, open = band(gap, mouth, 1e3, wg);
              float edge = band(side, wide - 0.0165, wide - 0.0125, wx) * open;
              if (kind > 2.5 && x > 0.0) yellow += edge; else white += edge;
              float middle = band(x, -0.0021, 0.0021, wx) * open * mix(beat(n, 0.3, 0.1, wn), 1.0, step(gap, 0.4));
              if (kind < 1.5) yellow += middle; else white += middle;
              if (zebra) {
                // the crossing for people, and the line where cars wait: only on the side they come from
                white += band(gap, 0.014, 0.086, wg) * beat(x + 1.0, 0.036, 0.019, wx);
                float ahead = -sign(dFdx(gap) * dFdx(n) + dFdy(gap) * dFdy(n));
                float comes = kind < 1.5 ? step(x * ahead, 0.0) : step(0.0, ahead);
                white += band(gap, 0.104, 0.114, wg) * comes * band(side, -1.0, wide - 0.012, wx);
              }
            } else if (kind > 3.5 && gap > 50.0) {
              // a car park: two rows of bays back to back, then a lane, and so on (vehicles are drawn half as large again)
              float row = fract(x / 0.58) * 0.58;
              white = beat(n, 0.09, 0.0036, wn) * band(row, 0.004, 0.356, wx) + band(row, 0.1782, 0.1818, wx);
            }
            // paint lies on the stones; it is gone in the pits, and where it has worn off
            float holds = smoothstep(0.02, 0.34, s.w + 0.5 * smoothstep(0.25, 0.6, g2.b)) * mix(1.0, min(net.z / 0.5, 1.0), old);
            white = min(white, 1.0) * mix(0.8, holds, close);
            yellow = min(yellow, 1.0) * mix(0.8, holds, close);
            c = mix(mix(c, vec3(0.74, 0.74, 0.71) * (0.86 + 0.14 * s.z), white), vec3(0.72, 0.42, 0.04) * (0.86 + 0.14 * s.z), yellow);
            gloss = mix(gloss, 0.3, max(white, yellow));
            bump.xz = s.xy * (slabs ? 0.45 : 0.6) * (1.0 - 0.6 * patchy);
            cave = 0.72 + 0.28 * smoothstep(0.0, 0.5, s.w);
          } else if (kind > 5.5 && kind < 6.5) {
            vec4 s = flatStuff(P, ${STUFF.concrete}.0, 25.0, 0.5);
            float out_ = side - wide, stone = 1.0 - band(out_, 0.0062, 1.0, wx);
            // tiles: a groove round each, none quite like its neighbour, a few of them sunk or broken
            const float TILE = 0.0108;
            vec2 t = vec2(n, side) / TILE, id = floor(t), f = fract(t);
            float luck = toss(id), other = toss(id + 17.0);
            float line = min(beat(n, TILE, 0.0006, wn) + beat(side, TILE, 0.0006, wx), 1.0);
            vec3 tile = c * (0.88 + 0.24 * luck);
            float rows = floor(out_ / TILE + 0.5);
            // (a row of red ones along the kerb)
            tile = mix(tile, vec3(0.34, 0.15, 0.105) * (0.8 + 0.4 * luck), 0.8 * band(out_, TILE * 1.2, TILE * 2.2, wx) * step(0.0, 1.0 - float(median)));
            tile *= s.z * mix(1.0, min(net.z / 0.5, 1.0), step(0.8, other));
            tile *= 1.0 - 0.62 * line;
            c = tile;
            bump.xz = s.xy * 0.4 + (along * (toss(id + 3.0) - 0.5) + across * sign(x) * (toss(id + 9.0) - 0.5)) * 0.07 * closer;
            // grime along the wall and in the corners
            c *= 0.82 + 0.18 * smoothstep(0.2, 0.62, g2.r * 0.55 + g1.b * 0.45);
            if (stone > 0.0) {
              // the kerb: a gutter of concrete, the face of the stone, and its top, painted red and white near a crossing
              float stripe = beat(n, 0.06, 0.03, wn), signal = 1.0 - smoothstep(0.38, 0.4, gap), gutter = 1.0 - band(out_, -0.0052, 1.0, wx), face = band(out_, -0.0052, 0.0, wx);
              vec3 top = mix(vec3(0.42, 0.405, 0.37), mix(vec3(0.7, 0.69, 0.66), vec3(0.5, 0.03, 0.025), stripe), signal * (0.55 + 0.45 * smoothstep(0.15, 0.45, s.w + g2.b * 0.4)));
              if (median) top = mix(vec3(0.04), vec3(0.68, 0.67, 0.64), beat(n, 0.048, 0.024, wn));
              vec3 low = vec3(0.3, 0.28, 0.245);
              top = mix(top, low, gutter) * s.z * (1.0 - 0.5 * beat(n + 0.01, 0.048, 0.0006, wn));
              // (dark where the gutter meets the stone; every few metres a grating)
              top *= 1.0 - 0.45 * band(out_, -0.0072, -0.0042, wx);
              float grate = band(fract(n / 0.36) * 0.36, 0.1, 0.122, wn) * band(out_, -0.0185, -0.0062, wx);
              top = mix(top, vec3(0.03), grate * (0.35 + 0.65 * beat(n, 0.0028, 0.0016, wn)));
              c = mix(c, top, stone);
              bump.xz += -across * sign(x) * face * 1.7;
              cave = mix(1.0, 0.7, face);
              gloss = 0.16;
            }
          } else if (track) {
            // the railway: broken stone, sleepers of concrete, and the foot and the polished head of the rails
            vec4 s = flatStuff(P, ${STUFF.earth}.0, 50.0, 0.484);
            c *= 0.4 + 0.6 * s.z * s.z;
            bump.xz = s.xy * 1.3;
            cave = 0.55 + 0.45 * smoothstep(0.1, 0.5, s.w);
            float sleeper = beat(n + 9.0, 0.0216, 0.0088, wn) * band(side, -1.0, 0.037, wx), foot = band(side, 0.0146, 0.0224, wx), head = band(side, 0.0168, 0.0202, wx);
            c = mix(c, vec3(0.37, 0.355, 0.32) * (0.75 + 0.5 * s.w), 0.85 * sleeper);
            c = mix(c, vec3(0.13, 0.075, 0.045), 0.85 * foot);
            c = mix(c, vec3(0.3, 0.3, 0.31), head);
            bump.xz *= 1.0 - max(sleeper * 0.7, foot);
            gloss = mix(gloss, 0.75, head);
            sheen = mix(sheen, 0.5, head);
          } else if (kind > 4.5 && kind < 5.5) {
            // For whoever stands beside it, water is murky and lies lower than the street: the look goes on below the
            // surface drawn here, down to the water or to the wall of the canal, whichever it meets first
            c = vec3(0.04, 0.075, 0.048) * (0.65 + 0.7 * g2.g);
            gloss = 0.97;
            sheen = 0.02;
            vec2 wave = texture2D(uGrain, P * 2.3 + uDrift).rg + texture2D(uGrain, P * 9.0 - uDrift * 3.0).ba * 0.5 - 0.75;
            bump.xz = wave * 0.12;
            if (wide > 0.0 && !zebra) {
              bool stone = gap < 1.5;
              vec3 V = vDtl - cameraPosition;
              vec2 slide = V.xz / max(-V.y, 0.002);
              float deep = ${DEEP}, run = dot(slide, across), s = run < 0.0 ? -1.0 : 1.0;
              float down = (s * wide - x) / (run + s * (stone ? 0.02 : 1.6)), under = down / deep;
              if (under < 1.0) {
                gloss = 0.12;
                bump = vec3(0.0);
                float at = dot(P + slide * down, along), stain = textureLod(uGrain, vec2(at * 0.9, down * 4.0), 1.0).g;
                c = stone
                  ? vec3(0.4, 0.375, 0.32) * (0.72 + 0.5 * stain) * (1.0 - 0.35 * step(fract(at / 0.12), 0.03) * close) * mix(1.0, 0.3, smoothstep(0.35, 0.95, under + (stain - 0.5) * 0.5))
                  : mix(vec3(0.15, 0.17, 0.05), vec3(0.09, 0.07, 0.035), smoothstep(0.2, 0.8, under + (stain - 0.5) * 0.7)) * (0.7 + 0.6 * stain);
                c *= 0.85;
              } else c *= 1.0 - 0.45 * smoothstep(1.6, 1.0, under);
            }
          } else {
            // everything else that is flat, after its colour: lawn, earth or concrete
            float green = smoothstep(0.0, 0.03, c.g - max(c.r, c.b)), brown = smoothstep(1.2, 1.5, c.r / max(c.b, 0.01)) * (1.0 - green);
            vec4 s = green > 0.5 ? flatStuff(P, ${STUFF.grass}.0, 25.0, 0.374) : flatStuff(P, brown > 0.5 ? ${STUFF.earth}.0 : ${STUFF.concrete}.0, 25.0, 0.49);
            if (green > 0.5) {
              // (the greens of the map are too bright from so near: a lawn of this town is drier in places, and trodden in others)
              c = mix(c, dot(c, vec3(0.25, 0.65, 0.1)) * vec3(0.86, 1.12, 0.36), 0.7);
              c *= mix(vec3(1.0), vec3(1.2, 1.0, 0.72), smoothstep(0.45, 0.8, g1.g * 0.6 + g2.r * 0.4) * 0.7) * (0.8 + 0.12 * big);
              float worn = smoothstep(0.56, 0.76, g2.g * 0.6 + g1.b * 0.4 + (0.3 - s.w) * 0.25);
              c = mix(c * (0.27 + 0.73 * s.z), vec3(0.28, 0.22, 0.148) * (0.9 + 0.2 * big), worn * 0.65);
            } else c *= s.z;
            bump.xz = s.xy * (green > 0.5 ? 0.8 : 0.5);
            cave = green > 0.5 ? 0.55 + 0.45 * smoothstep(0.0, 0.5, s.w) : 0.75 + 0.25 * smoothstep(0.0, 0.5, s.w);
            thin = green * 0.3;
          }`
// (painted water moves a little, for the driver)
const stirred = new T.Vector2()
function surfaceMaterial(o = {}) {
  const mat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, ...o })
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uGrain: { value: grain }, uTop: skyTint.top, uHaze: skyTint.haze, uDusk: windowGlow, uDrift: { value: stirred } })
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 rd;\nvarying vec4 vRoad;\nvarying vec3 vDtl;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvRoad = rd;\nvDtl = (modelMatrix * vec4(transformed, 1.0)).xyz;')
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec4 vRoad;\nvarying vec3 vDtl;\nuniform sampler2D uGrain;\nuniform vec3 uTop, uHaze;\nuniform float uDusk;\nuniform vec2 uDrift;\nfloat mirror = 0.0;\nvec3 lamps = vec3(0.0);${COVER}`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        {
          float kind = floor(vRoad.w + 0.0005), wide = vRoad.w - kind;
          bool zebra = kind > 15.5;
          if (zebra) kind -= 16.0;
          // the pavement of a divided road: on the right it is only the kerb of the median
          bool track = kind > 10.5, court = kind > 9.5 && !track, median = kind > 8.5 && !court && !track && vRoad.x > 0.0;
          if (court) kind = 0.0;
          else if (track) kind = 8.0;
          else if (kind > 8.5) kind = 6.0;
          vec2 P = vDtl.xz;
          float fw = fwidth(P.x) + fwidth(P.y), close = 1.0 - smoothstep(0.02, 0.07, fw), closer = 1.0 - smoothstep(0.004, 0.013, fw);
          vec4 g1 = texture2D(uGrain, P * 0.140625), g2 = texture2D(uGrain, P * 0.7);
          float big = g1.r * 0.55 + g2.g * 0.45;
          float x = vRoad.x, n = vRoad.y, gap = vRoad.z, side = abs(x);
          float wx = max(fwidth(x), 1e-5), wn = max(fwidth(n), 1e-5), wg = max(fwidth(gap), 1e-5);
          vec3 c = diffuseColor.rgb;
          #ifdef STREET
          ${STREET_LOOK}
          #else
          vec4 g3 = texture2D(uGrain, P * 3.1);
          float fine = g3.b;
          c *= 1.0 + (big - 0.5) * close * 0.34 + (fine - 0.5) * closer * 0.3;
          if (kind < 4.5) {
            // repairs: a darker rectangle here and there
            vec2 slab = vec2(floor(n / 0.23), floor(x / max(wide, 0.05)));
            float luck = toss(slab + 3.1), a0 = 0.05 + 0.1 * toss(slab + 7.7), b0 = 0.1 + 0.35 * toss(slab + 1.3);
            float inX = fract(x / max(wide, 0.05)), inN = fract(n / 0.23) * 0.23;
            float patchy = band(inN, a0 * 0.6, a0 * 0.6 + 0.1, wn) * band(inX, b0, b0 + 0.45, wx / max(wide, 0.05)) * step(luck, 0.13) * close;
            c *= 1.0 - 0.17 * patchy;
            // cracks
            c *= 1.0 - 0.3 * closer * band(g2.r, 0.496, 0.504, max(fwidth(g2.r), 0.006)) * step(0.52, g1.g);
          }
          if (kind < 0.5) {
            // a soi of concrete slabs
            float joint = beat(n + 9.0, 0.15, 0.0014, wn) + (court ? beat(x + 9.0, 0.15, 0.0014, wx) : band(x, -0.0008, 0.0008, wx));
            c *= 1.0 - 0.4 * min(joint, 1.0);
            if (court) {
              // The forecourt of a petrol station (gap: the half sizes of its roof): darker where the cars stand and drip,
              // and bright at night, under the lamps
              vec2 out_ = max(abs(vec2(x, n)) - vec2(floor(gap + 0.0005) * 0.001, fract(gap + 0.0005)), 0.0);
              float far = length(out_);
              c *= 1.0 - close * 0.22 * (1.0 - smoothstep(0.0, 0.05, far)) * smoothstep(0.46, 0.7, g2.r * 0.6 + g2.a * 0.4);
              lamps = c * vec3(1.0, 0.97, 0.9) * uDusk * 0.62 * (1.0 - smoothstep(0.0, 0.34, far));
            }
          } else if (kind < 3.5) {
            // the lanes: oil down the middle, polished where the wheels run
            float lane = abs(side - wide * 0.5);
            c *= 1.0 - close * (0.13 * exp(-lane * lane / 0.0001) - 0.05 * exp(-pow(lane - 0.024, 2.0) / 0.00005));
            float white = 0.0, yellow = 0.0, mouth = zebra ? 0.125 : 0.02, open = band(gap, mouth, 1e3, wg);
            float edge = band(side, wide - 0.0165, wide - 0.012, wx) * open;
            if (kind > 2.5 && x > 0.0) yellow += edge; else white += edge;
            float middle = band(x, -0.0023, 0.0023, wx) * open * mix(beat(n, 0.3, 0.1, wn), 1.0, step(gap, 0.4));
            if (kind < 1.5) yellow += middle; else white += middle;
            if (zebra) {
              // the crossing for people, and the line where cars wait: only on the side they come from
              white += band(gap, 0.014, 0.086, wg) * beat(x + 1.0, 0.036, 0.019, wx);
              float ahead = -sign(dFdx(gap) * dFdx(n) + dFdy(gap) * dFdy(n));
              float comes = kind < 1.5 ? step(x * ahead, 0.0) : step(0.0, ahead);
              white += band(gap, 0.104, 0.114, wg) * comes * band(side, -1.0, wide - 0.012, wx);
            }
            float worn = 0.72 + 0.28 * smoothstep(0.3, 0.6, g2.b) - 0.35 * closer * step(0.6, fine);
            c = mix(c, vec3(0.8, 0.8, 0.77), min(white, 1.0) * worn);
            c = mix(c, vec3(0.78, 0.5, 0.06), min(yellow, 1.0) * worn);
          } else if (kind < 4.5 && gap > 50.0) {
            // a car park: two rows of bays back to back, then a lane, and so on (vehicles are drawn half as large again)
            float row = fract(x / 0.58) * 0.58;
            float lines = beat(n, 0.09, 0.0036, wn) * band(row, 0.004, 0.356, wx) + band(row, 0.1782, 0.1818, wx);
            c = mix(c, vec3(0.8, 0.8, 0.77), min(lines, 1.0) * (0.7 + 0.25 * smoothstep(0.3, 0.6, g2.b) - 0.3 * closer * step(0.6, fine)));
            c *= 1.0 - close * 0.1 * exp(-pow(row - 0.468, 2.0) / 0.0012);
          } else if (kind > 5.5 && kind < 6.5) {
            // the pavement: a kerb stone, painted red and white near a crossing, and tiles
            float out_ = side - wide;
            float line = beat(n, 0.0216, 0.0011, wn) + beat(side, 0.0216, 0.0011, wx);
            c *= 1.0 - 0.3 * closer * min(line, 1.0);
            c *= 1.0 + 0.12 * closer * (toss(floor(vec2(n, side) / 0.0216)) - 0.5);
            float stripe = beat(n, 0.06, 0.03, wn), signal = 1.0 - smoothstep(0.38, 0.4, gap);
            vec3 stone = mix(vec3(0.5, 0.49, 0.46), mix(vec3(0.76, 0.75, 0.72), vec3(0.56, 0.035, 0.03), stripe), signal);
            if (median) stone = mix(vec3(0.045), vec3(0.74, 0.73, 0.7), beat(n, 0.048, 0.024, wn));
            c = mix(c, stone * (0.86 + 0.28 * g2.g), band(out_, -0.02, median ? 0.0125 : 0.0062, wx));
            c *= 1.0 - 0.35 * band(out_, 0.0062, 0.0074, wx);
          } else if (track) {
            // the railway, for whoever is down there with it (the map has larger sleepers and rails of its own): broken
            // stone, sleepers of concrete, and the foot and the polished head of the rails
            if (!isOrthographic) {
              c *= 1.0 + (texture2D(uGrain, P * 7.3).g - 0.5) * closer * 0.9;
              c = mix(c, vec3(0.37, 0.355, 0.32) * (0.8 + 0.4 * g2.b), 0.85 * beat(n + 9.0, 0.0216, 0.0088, wn) * band(side, -1.0, 0.037, wx));
              c = mix(c, vec3(0.15, 0.095, 0.065), 0.8 * band(side, 0.0146, 0.0224, wx));
              c = mix(c, vec3(0.46, 0.46, 0.47), 0.8 * band(side, 0.0168, 0.0202, wx));
            }
          } else if (kind > 4.5 && kind < 5.5) {
            mirror = 1.0;
            if (isOrthographic) c *= vec3(0.4, 1.4, 1.5);
            else {
              // For whoever stands beside it, it is murky and lies lower than the street: the look goes on below the
              // surface drawn here, down to the water or to the wall of the canal, whichever it meets first
              c = vec3(0.04, 0.075, 0.048) * (0.65 + 0.7 * g2.g);
              vec2 q1 = dFdx(P), q2 = dFdy(P);
              vec2 g = vec2(dFdx(x) * q2.y - dFdy(x) * q1.y, dFdy(x) * q1.x - dFdx(x) * q2.x) * sign(q1.x * q2.y - q1.y * q2.x);
              if (wide > 0.0 && !zebra && dot(g, g) > 0.0) {
                g = normalize(g);
                bool stone = gap < 1.5;
                vec3 V = vDtl - cameraPosition;
                vec2 slide = V.xz / max(-V.y, 0.002);
                float deep = ${DEEP}, run = dot(slide, g), s = run < 0.0 ? -1.0 : 1.0;
                float down = (s * wide - x) / (run + s * (stone ? 0.02 : 1.6)), under = down / deep;
                if (under < 1.0) {
                  mirror = 0.0;
                  float at = dot(P + slide * down, vec2(-g.y, g.x)), stain = textureLod(uGrain, vec2(at * 0.9, down * 4.0), 1.0).g;
                  c = stone
                    ? vec3(0.4, 0.375, 0.32) * (0.72 + 0.5 * stain) * (1.0 - 0.35 * step(fract(at / 0.12), 0.03) * close) * mix(1.0, 0.3, smoothstep(0.35, 0.95, under + (stain - 0.5) * 0.5))
                    : mix(vec3(0.15, 0.17, 0.05), vec3(0.09, 0.07, 0.035), smoothstep(0.2, 0.8, under + (stain - 0.5) * 0.7)) * (0.7 + 0.6 * stain);
                  c *= 0.85;
                } else c *= 1.0 - 0.45 * smoothstep(1.6, 1.0, under);
              }
            }
          }
          #endif
          diffuseColor.rgb = c;
        }`,
      )
      .replace(
        '#include <opaque_fragment>',
        `outgoingLight += lamps;
        #ifndef STREET
        if (mirror > 0.5) {
          // water: the sky in small waves
          vec3 eye = isOrthographic ? vec3(0.0, 0.0, 1.0) : normalize(vViewPosition), up = (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz;
          float wave = isOrthographic ? 0.12 * (texture2D(uGrain, vDtl.xz * 2.3).g - 0.5) : 0.26 * (texture2D(uGrain, vDtl.xz * 2.3).g - 0.5) + 0.2 * (texture2D(uGrain, vDtl.xz * 11.0).b - 0.5);
          float face = clamp(dot(eye, up) + wave, 0.0, 1.0), f = 0.04 + (isOrthographic ? 0.8 : 0.66) * pow(1.0 - face, 4.0);
          outgoingLight = mix(outgoingLight, mix(uHaze, uTop, 0.35 + 0.4 * face) * (isOrthographic ? vec3(1.0) : vec3(0.6, 0.83, 0.74)), f);
        }
        #endif
        #include <opaque_fragment>`,
      )
  }
  mat.customProgramCacheKey = () => 'surface'
  return mat
}
// open ground: grass, and concrete and trodden earth wherever the town is built up. How built up a place is comes
// from a small map (cityMap), made of the outlines of streets and buildings
const cityMap = { value: null }
function groundMaterial(o = {}) {
  const mat = new T.MeshLambertMaterial({ flatShading: true, ...o })
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uGrain: { value: grain }, uCity: cityMap, uBoard: { value: new T.Vector2(1 / W, 1 / D) } })
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vDtl;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvDtl = (modelMatrix * vec4(transformed, 1.0)).xyz;')
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vDtl;\nuniform sampler2D uGrain, uCity;\nuniform vec2 uBoard;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        {
          vec2 P = vDtl.xz;
          float fw = fwidth(P.x) + fwidth(P.y), close = 1.0 - smoothstep(0.02, 0.07, fw), closer = 1.0 - smoothstep(0.004, 0.013, fw);
          vec4 g1 = texture2D(uGrain, P * 0.140625), g2 = texture2D(uGrain, P * 0.6), g3 = texture2D(uGrain, P * 2.9);
          float big = g1.r * 0.55 + g2.g * 0.45, fine = g3.b;
          vec3 c = diffuseColor.rgb;
          #ifdef STREET
          // Lawn and weeds, trodden earth, old concrete: which of them wins is a matter of how high its grains stand there
          float built = texture2D(uCity, P * uBoard + 0.5).r + (g1.b - 0.5) * 0.3 + (g2.a - 0.5) * 0.22;
          // (in the middle of the town every yard is paved: bare soil only where houses stand further apart)
          float bare = smoothstep(0.5, 0.75, g1.a * 0.6 + g2.b * 0.4) * (1.0 - smoothstep(0.5, 0.66, texture2D(uCity, P * uBoard + 0.5).r)), dry = smoothstep(0.45, 0.8, g1.g * 0.6 + g2.r * 0.4);
          vec4 soil = flatStuff(P, ${STUFF.earth}.0, 25.0, 0.484), other = built > 0.3 ? flatStuff(P, ${STUFF.concrete}.0, 25.0, 0.5) : vec4(0.0), lawn = built < 0.66 ? flatStuff(P, ${STUFF.grass}.0, 25.0, 0.374) : vec4(0.0);
          float paved = smoothstep(0.42, 0.56, built + (soil.w - 0.35) * 0.12), stony = (1.0 - bare) * smoothstep(0.4, 0.6, built + (soil.w - 0.4) * 0.3);
          // (the bright greens of the map, as grass is)
          c = mix(c, dot(c, vec3(0.25, 0.65, 0.1)) * vec3(0.86, 1.12, 0.36), 0.7);
          vec3 green = mix(c, c * vec3(1.2, 1.0, 0.72), dry * 0.7) * (0.8 + 0.12 * big);
          // (the lawn is thin in places, and there the soil shows)
          float thinner = smoothstep(0.52, 0.72, g2.g * 0.6 + g1.b * 0.4 + (0.3 - lawn.w) * 0.25);
          vec3 earth_ = vec3(0.35, 0.275, 0.185) * (0.9 + 0.2 * big) * soil.z;
          vec3 grassy = mix(green * (0.25 + 0.75 * lawn.z), earth_ * 0.8, thinner * 0.8);
          vec3 hard = mix(earth_, vec3(0.4, 0.375, 0.33) * (0.9 + 0.2 * big) * other.z, stony);
          c = mix(grassy, hard, paved);
          vec2 slope = mix(mix(lawn.xy * 0.8, soil.xy * 0.7, thinner), mix(soil.xy * 0.7, other.xy * 0.45, stony), paved);
          bump.xz = slope;
          thin = 0.3 * (1.0 - paved) * (1.0 - thinner);
          cave = mix(0.55 + 0.45 * smoothstep(0.0, 0.5, mix(lawn.w, soil.w, thinner)), 0.75 + 0.25 * smoothstep(0.0, 0.5, mix(soil.w, other.w, stony)), paved);
          diffuseColor.rgb = c;
          #else
          // grass: drier here, greener there
          c = mix(c, c * vec3(1.16, 1.02, 0.72), smoothstep(0.45, 0.8, g1.g * 0.6 + g2.r * 0.4) * 0.7);
          c *= 1.0 + (big - 0.5) * close * 0.4 + (fine - 0.5) * closer * 0.45;
          float town = texture2D(uCity, P * uBoard + 0.5).r + (g1.b - 0.5) * 0.3 + (g2.a - 0.5) * 0.22 * close;
          vec3 paved = mix(vec3(0.43, 0.405, 0.355), vec3(0.42, 0.34, 0.235), smoothstep(0.5, 0.75, g1.a * 0.6 + g2.b * 0.4));
          paved *= 1.0 + (big - 0.5) * 0.3 * close + (fine - 0.5) * 0.4 * closer;
          diffuseColor.rgb = mix(c, paved, smoothstep(0.42, 0.56, town));
          #endif
        }`,
      )
  }
  mat.customProgramCacheKey = () => 'ground'
  return mat
}
// how much of the neighbourhood of every spot (8 x 8 m) is street or building
function drawCityMap() {
  const S = 4,
    w = Math.floor(plotW / S),
    h = Math.floor(plotD / S)
  let a = new Float32Array(w * h),
    b = new Float32Array(w * h)
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      let n = 0
      for (let q = 0; q < S; q++) for (let p = 0, at = (j * S + q) * plotW + i * S; p < S; p++) if (plot[at + p]) n++
      a[j * w + i] = n / (S * S)
    }
  // smoothed with a window of 7 spots, twice each way
  const R = 3
  for (const [n, m, step, jump] of [[h, w, 1, w], [w, h, w, 1], [h, w, 1, w], [w, h, w, 1]]) {
    for (let j = 0; j < n; j++) {
      const o = j * jump
      let sum = 0
      for (let i = -R; i < m; i++) {
        if (i + R < m) sum += a[o + (i + R) * step]
        if (i - R - 1 >= 0) sum -= a[o + (i - R - 1) * step]
        if (i >= 0) b[o + i * step] = sum / (2 * R + 1)
      }
    }
    ;[a, b] = [b, a]
  }
  const t = new T.DataTexture(Uint8Array.from(a, (v) => clamp(v * 1.25, 0, 1) * 255), w, h, T.RedFormat)
  t.magFilter = t.minFilter = T.LinearFilter
  t.unpackAlignment = 1
  t.needsUpdate = true
  cityMap.value = t
}
// ---- where the busier streets cross each other ----
// for every road the stretches [from, to, zebra] that lie inside a crossing: its lines stop there
const ZEBRA = 0.05 // the middle of the stripes: so far from the edge of a crossing
function findMouths() {
  const cells = new Map(),
    busy = (ri) => (town.roadClass?.[ri] || 'major') !== 'minor',
    at = (x, z) => cellKey(Math.floor(x), Math.floor(z))
  for (const p of streets) {
    if (!busy(p.ri)) continue
    const x1 = p.x + p.l * p.c,
      z1 = p.z - p.l * p.s,
      e = p.hw + 0.05
    for (let i = Math.floor(min(p.x, x1) - e); i <= Math.floor(max(p.x, x1) + e); i++)
      for (let j = Math.floor(min(p.z, z1) - e); j <= Math.floor(max(p.z, z1) + e); j++) {
        const k = cellKey(i, j)
        if (!cells.has(k)) cells.set(k, [])
        cells.get(k).push(p)
      }
  }
  // crossings for people, where the map has them: [road, n]
  const across = new Map()
  for (const [ri, n] of town.traffic?.crossings || []) across.set(ri, [...(across.get(ri) || []), n])
  return roads.map((road, ri) => {
    if (!busy(ri)) return []
    const inside = (n) => {
      const [x, z, a] = road.at(n)
      if (lift[ri](n) > CLEAR) return false
      return (cells.get(at(x, z)) || []).some((p) => {
        if (p.ri === ri || Math.abs(sin(p.a - a)) < 0.4) return false
        const dx = x - p.x,
          dz = z - p.z,
          u = clamp(dx * p.c - dz * p.s, 0, p.l),
          e = roadW(p.ri)[1] / 2 + 0.012
        return (dx - p.c * u) ** 2 + (dz + p.s * u) ** 2 < e * e && !overhead(p, u)
      })
    }
    const edge = (a, b) => {
      // between a (one side) and b (the other): where it changes
      const was = inside(a)
      for (let i = 0; i < 6; i++) {
        const m = (a + b) / 2
        inside(m) === was ? (a = m) : (b = m)
      }
      return (a + b) / 2
    }
    const list = []
    let from = inside(0) ? 0 : null
    for (let n = 0; n < road.length; ) {
      const next = min(road.length, n + 0.05),
        now = inside(next)
      if (now && from === null) from = edge(n, next)
      if (!now && from !== null) {
        list.push([from, edge(n, next)])
        from = null
      }
      n = next
    }
    if (from !== null) list.push([from, road.length])
    // two crossings with hardly any road between them (the two carriageways of a wide street) are one
    const joined = []
    for (const m of list) joined.length && m[0] - joined.at(-1)[1] < 0.22 ? (joined.at(-1)[1] = m[1]) : joined.push(m)
    for (const m of joined) {
      const [x, z] = road.at((m[0] + m[1]) / 2)
      m.push((town.signals || []).some(([u, v]) => hypot(u - x, v - z) < 0.75))
    }
    // (stripes need a straight piece of street: across a bend they would be crooked)
    const straight = (n) => !road.parts.some((p, i) => i && Math.abs(p.start - n) < 0.075 && Math.abs(sin(p.a - road.parts[i - 1].a)) > 0.12) && n > 0.08 && n < road.length - 0.08
    for (const n of across.get(ri) || []) {
      // at the edge of a junction, or on its own between two of them
      const m = joined.find((m) => n > min(m[0], m[1]) - 0.2 && n < max(m[0], m[1]) + 0.2)
      if (m && m[0] > m[1]) continue
      if (m) {
        const side = n < (m[0] + m[1]) / 2 ? -1 : 1
        if (m[2] === true || straight(side < 0 ? m[0] - ZEBRA : m[1] + ZEBRA)) {
          m[2] = m[2] === true || m[2] === -side || side
          continue
        }
      }
      const at = [0, 0.05, -0.05, 0.1, -0.1, 0.15, -0.15, 0.2, -0.2, 0.26, -0.26, 0.32, -0.32, 0.4, -0.4].map((d) => n + d).find((v) => straight(v) && !joined.some((q) => v > min(q[0], q[1]) - 0.2 && v < max(q[0], q[1]) + 0.2))
      if (at !== undefined) joined.push([at + ZEBRA, at - ZEBRA, true])
    }
    return joined.sort((p, q) => p[0] + p[1] - q[0] - q[1])
  })
}
