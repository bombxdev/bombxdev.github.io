// ---- the sights of the park on the hill: พระโพธิสัตว์กวนอิม and the dragon whose back is the way up to her, ท้าวมหาพรหม
// with the elephant เอราวัณ, and the cable car from the hill of the Buddha to his. Their ground plans are those of
// OpenStreetMap, the heights of the halls were measured from the air, what they look like is after descriptions (README).
// They are pieces like the name boards (nameboards.js): metres, x to the right as you face the front, y up, z out of it ----
Object.assign(
  PLACES,
  (() => {
    // the corners of something with n equal sides, one of them in front; anticlockwise from above
    const around = (r, y, n = 8) => Array.from({ length: n }, (_, i) => [r * cos(((i + 0.5) / n) * 2 * PI), y, -r * sin(((i + 0.5) / n) * 2 * PI)])
    const ball = (q, x, y, z, r, color, n = 10, tall = 1) =>
      q.turned([-0.95, -0.6, 0, 0.6, 0.95].map((f) => [y + f * r * tall, r * Math.sqrt(1 - f * f), r * Math.sqrt(1 - f * f), x, z]), color, n)
    // a carving tool whose own places are counted from one that stands at x, y, z, k times as large, turned by t
    const nest = (q, x, y, z, k = 1, t = 0) => (dx = 0, dy = 0, dz = 0, m = 1, turn = 0) =>
      q.at(x + (cos(t) * dx + sin(t) * dz) * k, y + dy * k, z + (cos(t) * dz - sin(t) * dx) * k, k * m, t + turn)
    // a ring of roof round something with n sides: from r0 at height y0 in to r1 at y1, the corners swung up
    function skirt(q, n, r0, y0, r1, y1, { lift = 0.5, tiles, rim, under = 0xd9d2c2, m = 6, thick = 0.2, horns = 0.5 }) {
      const half = Math.tan(PI / n),
        ap = cos(PI / n)
      for (let side = 0; side < n; side++) {
        const t = (side / n) * 2 * PI,
          c = cos(t),
          s = sin(t),
          at = (f, row, drop = 0) => {
            const e = Math.abs(f) ** 4,
              o = ap * (row === 0 ? r0 * (1 + 0.035 * e) : row === 1 ? (r0 + r1) / 2 : r1),
              u = f * o * half,
              y = row === 0 ? y0 + lift * e : row === 1 ? (y0 + y1) / 2 - (y1 - y0) * 0.1 + lift * 0.25 * e : y1
            return [u * c + o * s, y - drop, o * c - u * s]
          }
        for (let i = 0; i < m; i++) {
          const p = sin((i / m - 0.5) * PI),
            e = sin(((i + 1) / m - 0.5) * PI),
            color = tiles[i % tiles.length]
          q.quad(at(p, 0), at(e, 0), at(e, 1), at(p, 1), color)
          q.quad(at(p, 1), at(e, 1), at(e, 2), at(p, 2), color)
          q.quad(at(p, 0, thick), at(e, 0, thick), at(e, 0), at(p, 0), rim)
          q.quad(at(p, 2, y1 - y0), at(e, 2, y1 - y0), at(e, 0, thick), at(p, 0, thick), under)
        }
        // the ridge down the corner, curling up at its end
        const [a, b, d] = [2, 1, 0].map((row) => at(1, row)),
          l = hypot(d[0], d[2]),
          [x, z] = [d[0] / l, d[2] / l],
          r = 0.11 + horns * 0.1
        q.limb([[...a, r], [...b, r], [...d, r], ...(horns ? [[d[0] + x * horns * 0.7, d[1] + horns * 0.5, d[2] + z * horns * 0.7, r * 0.8], [d[0] + x * horns * 0.8, d[1] + horns * 1.3, d[2] + z * horns * 0.8, 0.03]] : [])], rim, 5)
      }
    }
    // stairs out of a platform at height `from`, from z on outwards, until they meet the ground
    function down(q, x0, x1, z, from, level, colors, run = 0.3, rise = 0.17) {
      let n = 0
      for (; n < 60; n++) {
        const h = from - (n + 1) * rise,
          f = z + n * run,
          ground = [x0, (x0 + x1) / 2, x1].map((u) => level(u, f + run / 2))
        if (min(...ground) > h) break
        block(q, x0, x1, min(h - 0.4, min(...ground) - 0.3), h, f - 0.02, f + run, colors[n % colors.length])
      }
      return [z + n * run, from - n * rise]
    }
    // the sloping walls beside them
    function cheeks(q, x0, x1, z, from, [end, low], color, high = 0.85, thick = 0.36) {
      for (const x of [x0 - thick / 2, x1 + thick / 2]) {
        q.skin([x - thick / 2, x + thick / 2].map((u) => [[z, from + high], [end, low + high], [end, low - 1.6], [z, from - 3]].map(([w, y]) => [u, y, w])), color)
        block(q, x - 0.3, x + 0.3, low - 1, low + high + 0.35, end - 0.3, end + 0.3, color)
      }
    }
    // a lion that guards the stairs: he sits with his chest out, curls all round his face, his mouth a little open
    function lion(q, x, y, z, k, color, dark, turn = 0) {
      const at = nest(q, x, y, z, k, turn)
      at()
      q.box(0, 0.25, 0, 0.96, 0.5, 1.36, dark)
      q.box(0, 0.47, 0, 1.04, 0.07, 1.44, color)
      // back and chest, haunches, forelegs, paws
      q.limb([[0, 0.62, -0.42, 0.2], [0, 0.82, -0.34, 0.33], [0, 1.08, -0.16, 0.34], [0, 1.34, 0.04, 0.33], [0, 1.58, 0.1, 0.24]], color, 11)
      q.limb([[0, 0.86, 0.1, 0.12], [0, 1.12, 0.26, 0.2], [0, 1.36, 0.26, 0.2]], color, 8)
      for (const s of [-1, 1]) {
        q.limb([[s * 0.24, 0.86, -0.34, 0.15], [s * 0.34, 0.74, -0.12, 0.21], [s * 0.35, 0.6, 0.1, 0.12]], color, 8)
        q.limb([[s * 0.35, 0.57, 0, 0.08], [s * 0.35, 0.56, 0.3, 0.09], [s * 0.35, 0.55, 0.38, 0.05]], color, 7)
        q.limb([[s * 0.2, 1.3, 0.2, 0.15], [s * 0.21, 0.95, 0.36, 0.105], [s * 0.21, 0.62, 0.42, 0.095]], color, 8)
        q.limb([[s * 0.21, 0.58, 0.38, 0.1], [s * 0.21, 0.56, 0.56, 0.1], [s * 0.21, 0.55, 0.62, 0.05]], color, 7)
      }
      // the mane: curls in two rows round the face, and down the neck
      ball(q, 0, 1.74, 0.06, 0.37, dark, 10)
      for (let i = 0; i < 12; i++) {
        const t = (i / 12) * 2 * PI
        ball(q, 0.34 * sin(t), 1.76 + 0.34 * cos(t), 0.22, 0.1, dark, 6)
        ball(q, 0.38 * sin(t + 0.26), 1.74 + 0.38 * cos(t + 0.26), 0.02, 0.11, dark, 6)
      }
      for (const s of [-0.18, 0, 0.18]) ball(q, s, 1.36 - Math.abs(s) * 0.3, 0.36, 0.09, dark, 6)
      // the face
      ball(q, 0, 1.78, 0.26, 0.27, color, 11)
      q.limb([[0, 1.74, 0.4, 0.19], [0, 1.71, 0.55, 0.155], [0, 1.7, 0.6, 0.09]], color, 9)
      q.limb([[0, 1.57, 0.36, 0.14], [0, 1.52, 0.5, 0.1], [0, 1.52, 0.56, 0.05]], color, 8)
      q.box(0, 1.6, 0.5, 0.2, 0.07, 0.14, 0x8c2b22)
      for (const s of [-1, 1]) {
        q.limb([[s * 0.1, 1.6, 0.565, 0.022], [s * 0.1, 1.53, 0.57, 0.005]], 0xf7f4ea, 4)
        ball(q, s * 0.12, 1.87, 0.47, 0.055, 0xf7f4ea, 7)
        ball(q, s * 0.122, 1.87, 0.515, 0.026, 0x17120d, 6)
        q.limb([[s * 0.03, 1.91, 0.52, 0.03], [s * 0.13, 1.965, 0.48, 0.04], [s * 0.24, 1.93, 0.38, 0.02]], dark, 5)
        q.limb([[s * 0.24, 1.98, 0.16, 0.08], [s * 0.31, 2.14, 0.12, 0.02]], color, 6)
      }
      ball(q, 0, 1.79, 0.66, 0.06, dark, 7)
      // the tail stands up behind him
      q.limb([[0, 0.66, -0.58, 0.06], [0, 0.98, -0.66, 0.07], [0, 1.28, -0.58, 0.1], [0, 1.6, -0.48, 0.02]], dark, 7)
      q.at()
    }
    // a floor of nx by nz slabs with dark joints between them, all of it on one level (wheels would feel the smallest step).
    // y: how high it lies, or a function of z
    function paving(q, x0, x1, z0, z1, nx, nz, y, color, joint, gap = 0.06) {
      const up = typeof y === 'function' ? y : () => y,
        flat = (a, b, c, d, k) => q.quad([a, up(d), d], [b, up(d), d], [b, up(c), c], [a, up(c), c], k),
        cuts = (p, e, n) => Array.from({ length: n }, (_, i) => [p + ((e - p) * i) / n + (i ? gap / 2 : 0), p + ((e - p) * (i + 1)) / n - (i < n - 1 ? gap / 2 : 0)]),
        X = cuts(x0, x1, nx),
        Z = cuts(z0, z1, nz)
      Z.forEach(([c, d], j) => {
        X.forEach(([a, b], i) => {
          flat(a, b, c, d, color)
          if (i) flat(X[i - 1][1], a, c, d, joint)
        })
        if (j) flat(x0, x1, Z[j - 1][1], c, joint)
      })
    }
    // a tree of the wood round a place, r metres wide to each side. spot: the piece's own places in the town
    function tree(spot, u, w, size) {
      const [x, z] = spot(u, w),
        r = size / MPU,
        y = hillAt(x, z),
        a = dice(Math.round(u * 10), Math.round(w * 10), 3),
        h = r * (1.7 + a * 0.6),
        b = frame(x, z, 0, y)
      lots.push([x, z, r * 0.76])
      stakes.push({ x, z, r: 0.011, y, h: h * 0.9 })
      b(0, h * 0.48, 0, 0.0225, h, 0.0225, 0x7f6047, trunk)
      b(0, h, 0, r * 1.94, r * 2.37, r * 1.91, [0x347351, 0x448742, 0x3f7d3c, 0x258064][Math.floor(a * 4)], leaf)
      b(0.29 * r, h + 0.52 * r, -0.28 * r, r * 1.35, r * 1.55, r * 1.37, [0x6aab43, 0x5c9a3c, 0x8bb840][Math.floor(a * 97) % 3], leaf)
    }
    // ---- she herself, 9.6 m: a long robe in folds, a veil over the high hair, the vase with the dew in her left hand, the
    // right one raised with a twig of willow ----
    function merciful(q, jade, shade, deep, gold) {
      q.turned(
        [[0, 1.62, 1.2], [0.35, 1.5, 1.1], [1.2, 1.28, 0.95], [2.6, 1.14, 0.86], [4, 1.16, 0.84], [4.7, 1.2, 0.84], [5.4, 1, 0.72], [5.75, 0.98, 0.7], [6.4, 1.1, 0.74], [6.95, 1.2, 0.66], [7.2, 0.86, 0.54], [7.42, 0.36, 0.34], [7.75, 0.34, 0.34, 0, 0.05]],
        jade, 32, (t, y) => 1 + 0.055 * sin(t * 11) * max(0, 1 - y / 5.2),
      )
      q.turned([[5.35, 1.05, 0.77], [5.5, 1.07, 0.79], [5.66, 1.03, 0.76]], shade, 24)
      q.limb([[0, 5.5, 0.74, 0.14], [0.03, 4.6, 0.86, 0.2], [0, 3.2, 0.9, 0.22], [-0.03, 1.6, 0.98, 0.26], [0, 0.4, 1.14, 0.3]], shade, 7, 0.4)
      // the veil, from the crown of the hair down over the shoulders and the back
      q.turned([[4.4, 1.16, 0.5, 0, -0.5], [5.6, 1.2, 0.5, 0, -0.44], [6.6, 1.14, 0.5, 0, -0.34], [7.1, 0.98, 0.52, 0, -0.28], [7.6, 0.68, 0.55, 0, -0.18], [8.2, 0.68, 0.62, 0, -0.12], [8.8, 0.62, 0.6, 0, -0.1], [9.2, 0.45, 0.46, 0, -0.06], [9.44, 0.2, 0.22, 0, -0.04]], shade, 30)
      q.turned([[7.5, 0.12, 0.14, 0, 0.3], [7.56, 0.24, 0.26, 0, 0.24], [7.66, 0.35, 0.38, 0, 0.19], [7.8, 0.44, 0.47, 0, 0.15], [7.98, 0.505, 0.54, 0, 0.12], [8.18, 0.54, 0.575, 0, 0.1], [8.38, 0.55, 0.585, 0, 0.09], [8.58, 0.53, 0.56, 0, 0.085], [8.76, 0.46, 0.5, 0, 0.07], [8.9, 0.36, 0.38, 0, 0.055], [9, 0.24, 0.24, 0, 0.04]], jade, 30)
      q.turned([[8.82, 0.4, 0.4, 0, 0.1], [9.12, 0.36, 0.34, 0, 0.08], [9.44, 0.28, 0.26, 0, 0.05], [9.62, 0.05, 0.05, 0, 0.04]], deep, 12)
      q.limb([[-0.44, 8.62, 0.42, 0.05], [0, 8.84, 0.62, 0.09], [0.44, 8.62, 0.42, 0.05]], deep, 5)
      q.plate(0, 9.08, 0.42, 0.13, 0.05, gold, 8)
      for (const s of [-1, 1]) {
        q.limb([[s * 0.1, 8.42, 0.67, 0.012], [s * 0.2, 8.485, 0.64, 0.02], [s * 0.32, 8.48, 0.57, 0.018], [s * 0.42, 8.4, 0.48, 0.008]], deep, 5)
        // (eyes that look down: the lid, and its lower edge)
        q.limb([[s * 0.11, 8.26, 0.665, 0.03], [s * 0.2, 8.285, 0.645, 0.06], [s * 0.3, 8.285, 0.585, 0.055], [s * 0.39, 8.26, 0.51, 0.02]], jade, 7, 0.8)
        q.limb([[s * 0.1, 8.235, 0.675, 0.008], [s * 0.2, 8.215, 0.672, 0.014], [s * 0.31, 8.22, 0.6, 0.014], [s * 0.41, 8.255, 0.505, 0.006]], 0x8d978b, 5)
        // (ribbons that fall from the arms to the hem)
        q.limb([[s * 1.5, 5.4, 0.2, 0.12], [s * 1.78, 3.7, 0.25, 0.16], [s * 1.62, 1.9, 0.3, 0.17], [s * 1.9, 0.7, 0.36, 0.05]], shade, 6, 0.35)
      }
      q.limb([[0, 8.42, 0.66, 0.03], [0, 8.2, 0.71, 0.05], [0, 8.08, 0.73, 0.075], [0, 8.02, 0.69, 0.04]], jade, 8)
      q.limb([[-0.13, 7.875, 0.655, 0.012], [-0.05, 7.89, 0.69, 0.028], [0.05, 7.89, 0.69, 0.028], [0.13, 7.875, 0.655, 0.012]], 0xc99c92, 6)
      q.limb([[-0.09, 7.845, 0.67, 0.01], [0, 7.835, 0.69, 0.026], [0.09, 7.845, 0.67, 0.01]], 0xc99c92, 6)
      q.limb([[-0.64, 7.02, 0.5, 0.05], [-0.32, 6.62, 0.73, 0.06], [0, 6.46, 0.79, 0.1], [0.32, 6.62, 0.73, 0.06], [0.64, 7.02, 0.5, 0.05]], deep, 5)
      // her left arm and the vase
      q.limb([[1.02, 6.85, 0, 0.4], [1.42, 6, 0.1, 0.42], [1.5, 5.68, 0.2, 0.4], [1.46, 5.4, 0.42, 0.35], [1.3, 5.31, 0.72, 0.29], [1.05, 5.3, 0.95, 0.24], [0.74, 5.35, 1.12, 0.17]], jade, 14)
      q.limb([[1.36, 5.55, 0.5, 0.3], [1.48, 4.6, 0.56, 0.42], [1.54, 3.7, 0.58, 0.5], [1.52, 3.35, 0.57, 0.42], [1.5, 3.15, 0.56, 0.1]], shade, 14, 0.5)
      q.turned([[4.92, 0.12], [5, 0.2], [5.34, 0.27], [5.6, 0.12], [5.86, 0.1], [5.98, 0.17]].map(([y, r]) => [y, r, r, 0.6, 1.26]), jade, 10)
      // the right one
      q.limb([[-1.02, 6.85, 0, 0.4], [-1.45, 6.05, 0.15, 0.42], [-1.5, 5.72, 0.34, 0.4], [-1.4, 5.58, 0.62, 0.34], [-1.18, 5.72, 0.9, 0.28], [-0.95, 6, 1.05, 0.24], [-0.7, 6.5, 1.12, 0.17]], jade, 14)
      q.limb([[-1.28, 5.6, 0.72, 0.3], [-1.42, 4.7, 0.76, 0.42], [-1.45, 3.8, 0.72, 0.48], [-1.43, 3.45, 0.71, 0.4], [-1.4, 3.25, 0.7, 0.1]], shade, 14, 0.5)
      q.limb([[-0.7, 6.42, 1.12, 0.14], [-0.66, 6.85, 1.14, 0.13], [-0.64, 7.2, 1.12, 0.05]], jade, 6, 0.6)
      q.limb([[-0.66, 6.6, 1.24, 0.03], [-0.86, 7.3, 1.36, 0.03], [-1.15, 7.45, 1.5, 0.025], [-1.35, 7.1, 1.6, 0.015]], 0x7fa36a, 4)
    }
    // one of her two children: the golden boy, the girl of jade
    function child(q, x, y, z, k, color, dark) {
      q.at(x, y, z, k)
      q.turned([[0, 0.3], [0.14, 0.46], [0.3, 0.44], [0.34, 0.2]], 0xf3f2ea, 16, (t) => 1 + 0.08 * Math.abs(sin(t * 4)))
      q.turned([[0.32, 0.3, 0.26], [0.6, 0.27, 0.23], [1.05, 0.2, 0.17], [1.3, 0.22, 0.16], [1.42, 0.09, 0.09], [1.5, 0.08, 0.08]], color, 12)
      ball(q, 0, 1.66, 0.01, 0.19, color, 10)
      for (const s of [-1, 1]) {
        ball(q, s * 0.15, 1.85, 0, 0.075, dark, 6)
        q.limb([[s * 0.2, 1.3, 0, 0.08], [s * 0.27, 1.02, 0.08, 0.08], [s * 0.05, 1.12, 0.26, 0.05]], color, 5)
      }
      q.at()
    }
    // a guardian in armour with his halberd
    function general(q, x, y, z, k, turn, stone, metal) {
      q.at(x, y, z, k, turn)
      q.box(0, 0.2, 0, 0.9, 0.4, 0.8, 0x9fa39c)
      for (const s of [-1, 1]) q.limb([[s * 0.17, 1.15, 0, 0.14], [s * 0.2, 0.75, 0.04, 0.11], [s * 0.21, 0.42, 0.04, 0.13]], stone, 5)
      q.turned([[0.95, 0.34, 0.26], [1.3, 0.24, 0.19], [1.62, 0.34, 0.22], [1.78, 0.28, 0.18], [1.84, 0.1, 0.1]], stone, 9)
      ball(q, 0, 2, 0.01, 0.16, stone, 8)
      q.turned([[2.02, 0.19, 0.2], [2.16, 0.15, 0.16], [2.3, 0.04, 0.04], [2.44, 0.01, 0.01]], metal, 8)
      q.limb([[-0.34, 1.7, 0, 0.1], [-0.48, 1.4, 0.1, 0.09], [-0.42, 1.3, 0.3, 0.07]], stone, 5)
      q.limb([[0.34, 1.7, 0, 0.1], [0.5, 1.45, 0.08, 0.09], [0.46, 1.6, 0.28, 0.07]], stone, 5)
      q.limb([[0.46, 0.4, 0.3, 0.025], [0.46, 2.5, 0.3, 0.025]], metal, 5)
      q.skin([0.28, 0.32].map((w) => [[0.46, 2.4], [0.6, 2.55], [0.5, 2.95], [0.43, 2.5]].map(([u, v]) => [u, v, w])), metal)
      q.at()
    }
    // กวนอู: the red face, the long beard, the green robe, the halberd of the green dragon
    function guanYu(q, x, y, z, k) {
      q.at(x, y, z, k)
      q.box(0, 0.2, 0, 1.1, 0.4, 0.95, 0x8f2a22)
      q.turned([[0.4, 0.36, 0.3], [0.8, 0.34, 0.28], [1.25, 0.25, 0.21], [1.55, 0.36, 0.23], [1.74, 0.3, 0.19], [1.8, 0.1, 0.1]], 0x2c7a4c, 12)
      q.turned([[1.18, 0.29, 0.25], [1.28, 0.29, 0.25]], 0xd9a637, 12)
      ball(q, 0, 1.98, 0.02, 0.17, 0xa23c28, 10)
      q.turned([[2.02, 0.2, 0.21], [2.14, 0.18, 0.18], [2.24, 0.12, 0.12], [2.27, 0.02, 0.02]], 0x2c7a4c, 9)
      q.box(0, 2.16, 0.18, 0.12, 0.1, 0.04, 0xd9a637)
      q.limb([[0, 1.9, 0.17, 0.07], [0, 1.65, 0.24, 0.08], [0, 1.35, 0.25, 0.02]], 0x1f1a18, 6)
      q.limb([[0.36, 1.66, 0, 0.11], [0.52, 1.36, 0.1, 0.1], [0.48, 1.4, 0.32, 0.07]], 0x2c7a4c, 6)
      q.limb([[-0.36, 1.66, 0, 0.11], [-0.5, 1.3, 0.04, 0.1], [-0.2, 1.42, 0.26, 0.07]], 0x2c7a4c, 6)
      q.limb([[0.5, 0.4, 0.34, 0.03], [0.5, 2.5, 0.34, 0.03]], 0x7a2b20, 5)
      q.skin([0.32, 0.36].map((w) => [[0.48, 2.45], [0.66, 2.6], [0.7, 2.95], [0.5, 3.2], [0.54, 2.8]].map(([u, v]) => [u, v, w])), 0xcfd4d6)
      q.at()
    }
    // the fat laughing one who sits at the foot of the stairs
    function laughing(q, x, y, z, k, turn) {
      const gold = 0xe4b13e,
        shade = 0xc48f2a
      q.at(x, y, z, k, turn)
      q.box(0, -0.6, 0, 2.5, 1.8, 2, 0xa8281f)
      q.box(0, 0.32, 0, 2.7, 0.14, 2.2, 0xe0a834)
      for (const s of [-1, 1]) q.limb([[s * 0.35, 0.65, 0.1, 0.34], [s * 0.95, 0.62, 0.35, 0.3], [s * 0.45, 0.52, 0.8, 0.2]], shade, 7)
      q.turned([[0.4, 0.95, 0.75], [0.8, 1.02, 0.88, 0, 0.08], [1.2, 0.95, 0.82, 0, 0.08], [1.6, 0.72, 0.6], [1.85, 0.5, 0.4], [1.92, 0.24, 0.24]], gold, 16)
      q.plate(0, 1, 0.94, 0.05, 0.03, shade, 6)
      for (const s of [-1, 1]) {
        q.limb([[s * 0.62, 1.7, 0, 0.24], [s * 1.02, 1.25, 0.15, 0.22], [s * 0.82, 0.95, 0.62, 0.15]], shade, 7)
        q.limb([[s * 0.44, 2.3, 0, 0.08], [s * 0.5, 2.08, 0.02, 0.1], [s * 0.46, 1.9, 0.02, 0.05]], gold, 5)
        q.limb([[s * 0.1, 2.34, 0.4, 0.02], [s * 0.2, 2.38, 0.37, 0.025], [s * 0.3, 2.32, 0.3, 0.02]], 0x5a3a12, 4)
      }
      ball(q, 0, 2.25, 0.03, 0.43, gold, 12, 0.95)
      q.limb([[-0.2, 2.14, 0.37, 0.025], [0, 2.05, 0.43, 0.05], [0.2, 2.14, 0.37, 0.025]], 0x7a1f16, 5)
      q.at()
    }
    // a bronze urn on three legs under a little roof of its own
    function censer(q, x, y, z, k = 1) {
      const bronze = 0x8a6a34,
        dark = 0x6b4f26
      q.at(x, y, z, k)
      for (let i = 0; i < 3; i++) q.limb([[0.42 * cos(i * 2.094 + 0.5), 0, 0.42 * sin(i * 2.094 + 0.5), 0.09], [0.36 * cos(i * 2.094 + 0.5), 0.6, 0.36 * sin(i * 2.094 + 0.5), 0.11]], dark, 5)
      q.turned([[0.5, 0.3], [0.62, 0.52], [0.95, 0.62], [1.1, 0.55], [1.16, 0.62]], bronze, 14)
      q.turned([[1.1, 0.5], [1.17, 0.5]], 0xd8d2c2, 12)
      for (const s of [-1, 1]) q.limb([[s * 0.58, 1, 0, 0.05], [s * 0.78, 1.15, 0, 0.05], [s * 0.72, 1.42, 0, 0.05]], dark, 5)
      for (const [u, w] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) q.limb([[u * 0.38, 1.1, w * 0.38, 0.035], [u * 0.38, 2, w * 0.38, 0.035]], dark, 5)
      skirt(q, 4, 0.95, 1.98, 0.3, 2.4, { lift: 0.14, tiles: [bronze, 0x7d5f2d], rim: dark, m: 4, thick: 0.05, horns: 0.16 })
      q.turned([[2.38, 0.24], [2.5, 0.2], [2.66, 0.02]], dark, 7)
      for (let i = 0; i < 6; i++) q.box(0.3 * cos(i * 1.05), 1.3, 0.3 * sin(i * 1.05), 0.018, 0.36, 0.018, i % 2 ? 0xc0392b : 0xd9a637)
      q.at()
    }
    // an image of the Buddha who sits, his right hand on his knee
    function seated(q, x, y, z, k, turn, color) {
      q.at(x, y, z, k, turn)
      q.turned([[0, 0.62, 0.45], [0.1, 0.66, 0.48], [0.16, 0.56, 0.4], [0.24, 0.62, 0.44]], color, 14)
      q.limb([[-0.5, 0.36, 0.08, 0.13], [-0.1, 0.34, 0.32, 0.13], [0.3, 0.35, 0.26, 0.12], [0.5, 0.36, 0.08, 0.13]], color, 7)
      q.turned([[0.24, 0.5, 0.3], [0.42, 0.34, 0.24], [0.66, 0.24, 0.17], [0.92, 0.31, 0.18], [1.03, 0.2, 0.13], [1.08, 0.08, 0.08], [1.14, 0.08, 0.08]], color, 12)
      for (const s of [-1, 1]) q.limb([[s * 0.3, 0.95, 0, 0.08], [s * 0.39, 0.66, 0.06, 0.07], ...(s < 0 ? [[-0.36, 0.48, 0.24, 0.06], [-0.34, 0.36, 0.38, 0.03]] : [[0.24, 0.5, 0.24, 0.06], [0, 0.48, 0.3, 0.05]])], color, 6)
      q.turned([[1.12, 0.06, 0.07], [1.17, 0.12, 0.13], [1.28, 0.14, 0.155], [1.38, 0.13, 0.145], [1.45, 0.08, 0.09], [1.5, 0.05, 0.05], [1.68, 0.01, 0.01]], color, 10)
      q.at()
    }
    // the twelve animals of the years, each about a metre high, looking along z. four(): a body on four legs (l: half its
    // length, r: how thick, h: how high, n: where the head is: y and z)
    const both12 = (fn) => [-1, 1].forEach(fn),
      eyes = (q, x, y, z, r = 0.022) => both12((s) => ball(q, s * x, y, z, r, 0x14110e, 5))
    function four(q, c, { l = 0.45, r = 0.2, h = 0.44, n = [0.66, 0.56], head = 0.16, long = 0.2, snout = 0.1, thin = 1, tail, tuft = c }) {
      both12((s) => [-l * 0.72, l * 0.72].forEach((z) => q.limb([[s * r * 0.6, h, z, r * 0.46], [s * r * 0.64, h * 0.5, z + 0.02, r * 0.3 * thin], [s * r * 0.64, 0.01, z + 0.03, r * 0.34 * thin]], c, 6)))
      q.limb([[0, h + 0.02, -l * 1.1, r * 0.55], [0, h + 0.04, -l * 0.7, r], [0, h, 0, r * 0.95], [0, h + 0.03, l * 0.7, r * 1.05], [0, h + 0.07, l * 1.05, r * 0.65]], c, 9)
      q.limb([[0, h + 0.08, l * 0.75, r * 0.8], [0, n[0], n[1], head * 0.8]], c, 8)
      q.limb([[0, n[0] + 0.02, n[1] - head * 0.6, head * 0.75], [0, n[0] + 0.02, n[1] + 0.03, head], [0, n[0] - 0.03, n[1] + long, snout], [0, n[0] - 0.035, n[1] + long + 0.03, snout * 0.75]], c, 8)
      eyes(q, head * 0.72, n[0] + head * 0.42, n[1] + head * 0.72)
      if (tail) q.limb(tail, tuft, 5)
    }
    const YEARS = [
      // ชวด: the rat sits up; round ears, a long tail
      (q) => {
        const c = 0x8f8c89
        q.turned([[0, 0.24, 0.3, 0, -0.05], [0.22, 0.29, 0.32, 0, -0.04], [0.52, 0.2, 0.22], [0.68, 0.12, 0.13]], c, 10)
        q.limb([[0, 0.8, -0.06, 0.13], [0, 0.82, 0.08, 0.17], [0, 0.76, 0.28, 0.07], [0, 0.75, 0.34, 0.025]], c, 8)
        both12((s) => {
          q.plate(s * 0.17, 0.98, -0.02, 0.13, 0.04, 0xd8a29c, 10)
          q.limb([[s * 0.19, 0.52, 0.08, 0.06], [s * 0.14, 0.42, 0.26, 0.05], [s * 0.05, 0.48, 0.32, 0.03]], c, 5)
          q.limb([[s * 0.2, 0.06, 0, 0.08], [s * 0.2, 0.04, 0.3, 0.05]], 0xd8a29c, 5)
        })
        eyes(q, 0.1, 0.87, 0.2)
        q.limb([[0, 0.07, -0.3, 0.045], [0.26, 0.04, -0.42, 0.035], [0.44, 0.04, -0.16, 0.03], [0.4, 0.04, 0.16, 0.01]], 0xd8a29c, 5)
      },
      // ฉลู: the ox
      (q) => {
        four(q, 0x5e4334, { l: 0.52, r: 0.27, h: 0.5, n: [0.72, 0.7], head: 0.18, long: 0.24, snout: 0.13, tail: [[0, 0.62, -0.58, 0.035], [0, 0.34, -0.66, 0.03], [0, 0.2, -0.66, 0.055]], tuft: 0x2b201a })
        both12((s) => {
          q.limb([[s * 0.1, 0.87, 0.66, 0.05], [s * 0.34, 0.94, 0.64, 0.045], [s * 0.42, 1.16, 0.68, 0.01]], 0xe9e0ca, 6)
          q.limb([[s * 0.16, 0.8, 0.62, 0.04], [s * 0.34, 0.76, 0.6, 0.05]], 0x5e4334, 5, 0.5)
        })
        q.limb([[-0.08, 0.66, 0.97, 0.035], [0.08, 0.66, 0.97, 0.035]], 0x2b201a, 5)
      },
      // ขาล: the tiger
      (q) => {
        four(q, 0xe28b2a, { l: 0.5, r: 0.22, h: 0.46, n: [0.7, 0.62], head: 0.2, long: 0.17, snout: 0.13, tail: [[0, 0.5, -0.56, 0.05], [0, 0.6, -0.8, 0.045], [0, 0.92, -0.86, 0.035]] })
        for (const z of [-0.42, -0.24, -0.06, 0.12, 0.3]) q.limb([[-0.215, 0.44, z, 0.02], [-0.15, 0.64, z + 0.02, 0.026], [0.15, 0.64, z + 0.02, 0.026], [0.215, 0.44, z, 0.02]], 0x1c1611, 4)
        both12((s) => ball(q, s * 0.15, 0.9, 0.56, 0.065, 0xe28b2a, 7))
        both12((s) => ball(q, s * 0.06, 0.66, 0.8, 0.07, 0xf6f0e2, 7))
        q.box(0, 0.72, 0.86, 0.07, 0.045, 0.04, 0x1c1611)
      },
      // เถาะ: the golden rabbit
      (q) => {
        const c = 0xe7b432
        q.turned([[0, 0.24, 0.32, 0, -0.08], [0.2, 0.28, 0.34, 0, -0.08], [0.45, 0.2, 0.24, 0, -0.02], [0.58, 0.12, 0.13, 0, 0.05]], c, 10)
        ball(q, 0, 0.72, 0.1, 0.19, c, 10)
        both12((s) => {
          q.limb([[s * 0.07, 0.86, 0.06, 0.055], [s * 0.11, 1.08, 0, 0.075], [s * 0.12, 1.3, -0.04, 0.02]], c, 6, 0.6)
          q.limb([[s * 0.12, 0.34, 0.16, 0.07], [s * 0.1, 0.03, 0.28, 0.06]], c, 6)
          q.limb([[s * 0.22, 0.12, -0.08, 0.13], [s * 0.22, 0.05, 0.24, 0.06]], c, 6)
        })
        ball(q, 0, 0.16, -0.42, 0.09, 0xf6f0e2, 7)
        eyes(q, 0.12, 0.76, 0.24)
      },
      // มะโรง: the great naga, his head up, a crest on it
      (q) => {
        const c = 0x2f8f57
        q.limb(Array.from({ length: 20 }, (_, i) => [0.3 * cos(i * 0.62), 0.11 + i * 0.016, 0.3 * sin(i * 0.62) - 0.06, 0.13]), c, 8)
        q.limb([[0.1, 0.36, -0.28, 0.13], [0, 0.62, -0.24, 0.13], [0, 0.86, -0.02, 0.12], [0, 0.98, 0.16, 0.14], [0, 0.94, 0.38, 0.1], [0, 0.93, 0.46, 0.05]], c, 9)
        q.limb([[0, 0.5, -0.02, 0.07], [0, 0.74, 0.1, 0.08], [0, 0.86, 0.3, 0.05]], 0xe7cf8a, 6)
        q.limb([[0, 1.06, 0.14, 0.05], [0, 1.28, 0.02, 0.06], [0, 1.5, -0.14, 0.01]], 0xe4b13e, 5)
        both12((s) => q.limb([[s * 0.1, 1.04, 0.08, 0.04], [s * 0.2, 1.22, -0.06, 0.01]], 0xe4b13e, 5))
        both12((s) => ball(q, s * 0.1, 1.04, 0.26, 0.035, 0xf6f0e2, 6))
        q.limb([[0, 0.9, 0.44, 0.02], [0, 0.84, 0.58, 0.008]], 0xc8352a, 4)
      },
      // มะเส็ง: the small snake
      (q) => {
        const c = 0x8a7a2e
        q.limb(Array.from({ length: 22 }, (_, i) => [(0.34 - i * 0.008) * cos(i * 0.62), 0.09 + i * 0.013, (0.34 - i * 0.008) * sin(i * 0.62), 0.095 - (i < 4 ? (4 - i) * 0.02 : 0)]), c, 7)
        q.limb([[0.08, 0.36, 0.12, 0.085], [0, 0.55, 0.02, 0.085], [0, 0.72, 0.1, 0.1], [0, 0.72, 0.28, 0.08], [0, 0.7, 0.36, 0.03]], c, 8)
        q.limb([[0, 0.7, 0.36, 0.012], [0, 0.68, 0.48, 0.005]], 0xc8352a, 4)
        eyes(q, 0.07, 0.78, 0.24)
      },
      // มะเมีย: the horse
      (q) => {
        four(q, 0x8a5230, { l: 0.48, r: 0.21, h: 0.62, n: [1.06, 0.66], head: 0.12, long: 0.24, snout: 0.08, thin: 0.75, tail: [[0, 0.72, -0.52, 0.05], [0, 0.6, -0.68, 0.07], [0, 0.26, -0.7, 0.02]], tuft: 0x2a1c14 })
        q.limb([[0, 1.18, 0.58, 0.05], [0, 1.02, 0.44, 0.07], [0, 0.82, 0.3, 0.05]], 0x2a1c14, 5, 0.5)
        both12((s) => q.limb([[s * 0.06, 1.16, 0.62, 0.03], [s * 0.07, 1.27, 0.6, 0.008]], 0x8a5230, 5))
      },
      // มะแม: the goat
      (q) => {
        four(q, 0xf0ece0, { l: 0.42, r: 0.2, h: 0.46, n: [0.8, 0.54], head: 0.12, long: 0.18, snout: 0.07, thin: 0.8, tail: [[0, 0.56, -0.46, 0.05], [0, 0.66, -0.54, 0.02]] })
        both12((s) => {
          q.limb([[s * 0.05, 0.92, 0.52, 0.035], [s * 0.1, 1.1, 0.42, 0.03], [s * 0.15, 1.12, 0.26, 0.01]], 0x8f8468, 5)
          q.limb([[s * 0.1, 0.86, 0.5, 0.03], [s * 0.24, 0.82, 0.48, 0.035]], 0xf0ece0, 5, 0.5)
        })
        q.limb([[0, 0.72, 0.7, 0.04], [0, 0.56, 0.7, 0.008]], 0xd9d2bf, 5)
      },
      // วอก: the monkey
      (q) => {
        const c = 0x7a5434,
          face = 0xe3bf94
        q.turned([[0, 0.24, 0.22, 0, -0.04], [0.2, 0.25, 0.23, 0, -0.04], [0.48, 0.19, 0.17], [0.62, 0.1, 0.1]], c, 10)
        ball(q, 0, 0.78, 0.02, 0.18, c, 10)
        q.limb([[0, 0.8, 0.14, 0.11], [0, 0.72, 0.19, 0.08]], face, 8)
        both12((s) => {
          ball(q, s * 0.19, 0.79, 0, 0.065, face, 7)
          q.limb([[s * 0.17, 0.52, 0.02, 0.06], [s * 0.3, 0.34, 0.14, 0.055], [s * 0.16, 0.26, 0.3, 0.05]], c, 6)
          q.limb([[s * 0.15, 0.1, 0.06, 0.09], [s * 0.26, 0.24, 0.26, 0.07], [s * 0.24, 0.03, 0.34, 0.05]], c, 6)
        })
        eyes(q, 0.06, 0.83, 0.23)
        q.limb([[0, 0.08, -0.24, 0.04], [0.18, 0.06, -0.42, 0.035], [0.36, 0.28, -0.36, 0.03], [0.32, 0.44, -0.26, 0.015]], c, 5)
      },
      // ระกา: the cock
      (q) => {
        const c = 0xb5341f
        both12((s) => q.limb([[s * 0.09, 0.3, 0, 0.04], [s * 0.09, 0.03, 0.02, 0.03], [s * 0.1, 0.02, 0.14, 0.02]], 0xe4b13e, 5))
        q.limb([[0, 0.5, -0.3, 0.08], [0, 0.44, -0.12, 0.2], [0, 0.46, 0.08, 0.2], [0, 0.66, 0.2, 0.11], [0, 0.86, 0.22, 0.09], [0, 0.9, 0.24, 0.05]], c, 9)
        q.limb([[0, 0.62, 0.18, 0.13], [0, 0.8, 0.22, 0.095]], 0xe4b13e, 8)
        for (let i = 0; i < 5; i++) q.limb([[(i - 2) * 0.03, 0.5, -0.28, 0.05], [(i - 2) * 0.06, 0.86 - Math.abs(i - 2) * 0.06, -0.46, 0.055], [(i - 2) * 0.08, 0.72 - Math.abs(i - 2) * 0.1, -0.7, 0.012]], i % 2 ? 0x1f4a3a : 0x2b6b4f, 5, 0.5)
        q.limb([[0, 0.94, 0.12, 0.025], [0, 1.03, 0.2, 0.04], [0, 0.97, 0.3, 0.02]], 0xd8281e, 5, 0.6)
        q.limb([[0, 0.85, 0.3, 0.035], [0, 0.83, 0.42, 0.006]], 0xe4b13e, 5)
        q.limb([[0, 0.8, 0.3, 0.02], [0, 0.72, 0.3, 0.03]], 0xd8281e, 5)
        both12((s) => q.limb([[s * 0.17, 0.52, 0.08, 0.08], [s * 0.2, 0.44, -0.14, 0.09], [s * 0.15, 0.4, -0.3, 0.02]], 0x8a2315, 6, 0.5))
        eyes(q, 0.07, 0.9, 0.26, 0.018)
      },
      // จอ: the dog
      (q) => {
        four(q, 0xc98f4e, { l: 0.4, r: 0.17, h: 0.44, n: [0.74, 0.5], head: 0.14, long: 0.2, snout: 0.075, thin: 0.9, tail: [[0, 0.52, -0.44, 0.04], [0, 0.72, -0.54, 0.045], [0, 0.84, -0.44, 0.015]] })
        both12((s) => q.limb([[s * 0.09, 0.84, 0.46, 0.05], [s * 0.12, 0.98, 0.44, 0.012]], 0x8a5a2a, 5))
        ball(q, 0, 0.715, 0.735, 0.03, 0x1c1611, 6)
        q.turned([[0.6, 0.115, 0.13, 0, 0.36], [0.64, 0.115, 0.13, 0, 0.38]], 0xc8352a, 9)
      },
      // กุน: the pig
      (q) => {
        four(q, 0xe7a29a, { l: 0.44, r: 0.26, h: 0.38, n: [0.5, 0.54], head: 0.19, long: 0.16, snout: 0.09, thin: 0.9, tail: [[0, 0.48, -0.5, 0.025], [0.06, 0.54, -0.56, 0.022], [0, 0.6, -0.56, 0.02], [-0.04, 0.54, -0.6, 0.01]] })
        both12((s) => q.limb([[s * 0.11, 0.66, 0.54, 0.05], [s * 0.17, 0.74, 0.66, 0.015]], 0xd98a82, 5, 0.6))
        q.plate(0, 0.465, 0.73, 0.085, 0.03, 0xd98a82, 10)
        both12((s) => q.box(s * 0.03, 0.465, 0.765, 0.022, 0.035, 0.01, 0x6d332e))
      },
    ]
    // ---- what Thai temples are made of ----
    // a square with notched corners, anticlockwise from above
    const notched = (r, y, x = 0, z = 0, m = 0.68) => {
      const e = r * m
      return [[r, -e], [r, e], [e, e], [e, r], [-e, r], [-e, e], [-r, e], [-r, -e], [-e, -e], [-e, -r], [e, -r], [e, -e]].map(([a, b]) => [x + a, y, z - b])
    }
    // the tall top over a crossing or a small house for an image: notched storeys with flames along their edges, a bell, rings
    // and a needle. r: half as wide as its lowest storey, high: from y to the tip; far: what one sees from afar, near: the flames
    function spire(far, near, x, y, z, r, high, n, color, leaf_, bell = color) {
      const up = high * 0.35,
        step = up / n,
        size = (i) => r * (1 - 0.67 * Math.pow(i / n, 0.86))
      for (let i = 0; i < n; i++) {
        const R = size(i),
          Y = y + i * step,
          next = size(i + 1)
        far.skin([[Y, R * 0.88], [Y + step * 0.16, R * 1.03], [Y + step * 0.42, R * 1.05], [Y + step * 0.54, next * 1.0], [Y + step * 1.02, next * 0.9]].map(([h, q]) => notched(q, h, x, z)), i % 2 ? color : bell)
        if (!near) continue
        for (let side = 0; side < 4; side++) {
          const t = (side * PI) / 2,
            [c, s] = [cos(t), sin(t)],
            put = (u, b, o) => [x + u * c + o * s, Y + step * 0.4 + b, z + o * c - u * s]
          for (const u of [-0.34, 0, 0.34]) {
            const w = R * 0.16,
              [p, q, e] = [put(u * R - w, 0, R * 1.05), put(u * R + w, 0, R * 1.05), put(u * R, step * 0.62, R * 1.07)]
            near.tri(p, q, e, leaf_)
            near.tri(q, p, e, leaf_)
          }
          // (at the corners they bend outwards)
          for (const u of [-0.68, 0.68])
            near.limb([[...put(u * R, -0.04, R * 0.98), R * 0.1], [...put(u * R * 1.04, step * 0.4, R * 1.1), R * 0.085], [...put(u * R * 1.1, step * 0.95, R * 1.12), 0.012]], leaf_, 4)
        }
      }
      const R = r * 0.3,
        B = y + up,
        k = high / 9
      far.turned([[B - 0.02, R * 1.1], [B + k * 0.14, R * 1.2], [B + k * 0.24, R * 0.9], [B + k * 0.8, R * 0.72], [B + k * 1.15, R * 0.42]].map(([h, q]) => [h, q, q, x, z]), bell, 10)
      far.turned([[B + k * 1.1, R * 0.44], [B + k * 1.2, R * 0.58], [B + k * 1.3, R * 0.38], [B + k * 1.42, R * 0.46], [B + k * 1.54, R * 0.3], [B + k * 1.68, R * 0.38], [B + k * 1.8, R * 0.22], [B + k * 3.4, R * 0.09], [y + high, 0.012]].map(([h, q]) => [h, q, q, x, z]), color, 7)
    }
    // One step of a temple roof: two slopes, each in two lengths with a board between them, from z0 to the gable at z1; half: how
    // far the eaves reach out, eave and ridge: how high. Flames grow along its edge, the ends curl up, ช่อฟ้า stands on the top.
    // z points out of the gable. open: it has none (it runs into other roofs). field: what closes it, `back` behind its edge
    function roofStep(far, near, z0, z1, half, eave, ridge, { tiles, edge, under, eaves = edge, horn_ = edge, field = 0x5d3a2a, back = 0.3, open = false }) {
      const H = ridge - eave,
        m = [half * 0.65, eave + H * 0.32],
        low = [half * 0.62, m[1] - 0.3],
        rows = max(1, Math.round((z1 - z0) / 0.55)),
        th = 0.14
      for (const s of [-1, 1]) {
        const slope = (a, b, zA, zB, color, drop = 0) => {
          const p = [[s * a[0], a[1] - drop, zB], [s * a[0], a[1] - drop, zA], [s * b[0], b[1] - drop, zA], [s * b[0], b[1] - drop, zB]]
          far.quad(...(s > 0 !== drop > 0 ? p : p.reverse()), color)
        }
        // (the tiles lie in stripes up the slope)
        for (let i = 0; i < rows; i++) {
          const [a, b] = [i, i + 1].map((k) => z0 + ((z1 - z0) * k) / rows)
          slope(m, [0, ridge], a, b, tiles[i % tiles.length])
          slope([half, eave], low, a, b, tiles[(i + 1) % tiles.length])
        }
        slope(m, [0, ridge], z0, z1, under, th)
        slope([half, eave], low, z0, z1, under, th)
        // the boards along the eaves of both lengths
        for (const [x, y, h] of [[m[0], m[1], 0.28], [half, eave, 0.2]])
          far.skin([z0, z1].map((z) => [[s * x - 0.05, y - h, z], [s * x + 0.05, y - h, z], [s * x + 0.05, y + 0.04, z], [s * x - 0.05, y + 0.04, z]]), eaves)
        if (open) continue
        // the board along the gable
        for (const [p, q] of [[[half, eave], low], [m, [0, ridge]]]) beam(far, [s * p[0], p[1] - 0.02], [s * q[0], q[1] - 0.02], z1, 0.34, 0.14, edge)
        if (!near) continue
        // flames, and the curled ends
        for (const [p, q, n] of [[[half, eave], low, 3], [m, [0, ridge], 8]]) {
          const l = hypot(p[0] - q[0], p[1] - q[1]),
            [dx, dy] = [(q[0] - p[0]) / l, (q[1] - p[1]) / l]
          for (let i = 0; i < n; i++) {
            const f = ((i + 0.5) / n) * l,
              w = (l / n) * 0.5,
              at = (o, u) => [s * (p[0] + dx * (f + o) + dy * u), p[1] + dy * (f + o) - dx * u, z1],
              [a, b, c] = [at(-w, 0.12), at(w, 0.12), at(w * 1.2, 0.46)]
            near.tri(a, b, c, horn_)
            near.tri(b, a, c, horn_)
          }
          near.limb([[s * (p[0] - 0.08), p[1] - 0.05, z1, 0.15], [s * (p[0] + 0.24), p[1] + 0.02, z1, 0.15], [s * (p[0] + 0.44), p[1] + 0.34, z1, 0.11], [s * (p[0] + 0.32), p[1] + 0.72, z1, 0.06], [s * (p[0] + 0.44), p[1] + 1.05, z1, 0.01]], horn_, 5)
        }
      }
      // the ridge, and ช่อฟ้า at its end
      far.box(0, ridge + 0.05, (z0 + z1) / 2, 0.24, 0.24, z1 - z0, eaves)
      if (open) return
      if (near) near.limb([[0, ridge, z1 - 0.7, 0.14], [0, ridge + 0.2, z1 - 0.2, 0.19], [0, ridge + 0.55, z1 + 0.16, 0.13], [0, ridge + 0.85, z1 + 0.4, 0.1], [0, ridge + 1.3, z1 + 0.46, 0.055], [0, ridge + 1.75, z1 + 0.3, 0.01]], horn_, 6)
      const z = z1 - back,
        p = [[-half * 0.96, eave - 0.1], [half * 0.96, eave - 0.1], [low[0], low[1] - 0.1], [0, ridge - 0.1], [-low[0], low[1] - 0.1]].map(([x, y]) => [x, y, z])
      for (let i = 1; i < 4; i++) far.tri(p[0], p[i], p[i + 1], field)
    }
    // a garuda who stands with his wings spread and his arms raised, about two metres high
    function garuda(q, c) {
      q.limb([[0, 0.6, 0, 0.13], [0, 0.95, 0.06, 0.2], [0, 1.24, 0.03, 0.15], [0, 1.37, 0.03, 0.07]], c, 7)
      q.turned([[1.34, 0.08], [1.42, 0.13], [1.56, 0.11], [1.62, 0.14], [1.7, 0.06], [1.98, 0.005]].map(([y, r]) => [y, r, r, 0, 0.05]), c, 7)
      q.limb([[0, 1.47, 0.15, 0.05], [0, 1.43, 0.28, 0.01]], c, 5)
      q.limb([[0, 0.7, -0.1, 0.12], [0, 0.34, -0.16, 0.16], [0, 0.02, -0.1, 0.03]], c, 5, 0.5)
      for (const s of [-1, 1]) {
        q.limb([[s * 0.14, 1.24, 0.03, 0.07], [s * 0.44, 1.2, 0.06, 0.06], [s * 0.54, 1.62, 0.05, 0.045], [s * 0.46, 1.84, 0.05, 0.012]], c, 5)
        q.limb([[s * 0.08, 0.66, 0.02, 0.11], [s * 0.32, 0.44, 0.14, 0.09], [s * 0.22, 0.06, 0.06, 0.055], [s * 0.28, 0.02, 0.18, 0.03]], c, 5)
        for (let i = 0; i < 3; i++) q.limb([[s * 0.1, 1.12 - i * 0.12, -0.06, 0.1], [s * (0.46 - i * 0.05), 0.98 - i * 0.17, -0.1, 0.085], [s * (0.64 - i * 0.07), 0.66 - i * 0.19, -0.1, 0.01]], c, 4)
      }
    }
    // small lozenges all over something round (list: [height, half width, half depth] from the bottom up), n in a ring
    function scales(q, x, z, list, n, size, colors) {
      const [y0, y1] = [list[0][0], list[list.length - 1][0]],
        rows = Math.round((y1 - y0) / (size * 0.9)),
        at = (y) => {
          let i = 0
          while (i + 2 < list.length && list[i + 1][0] < y) i++
          const [p, e] = [list[i], list[i + 1]],
            f = clamp((y - p[0]) / (e[0] - p[0]), 0, 1)
          return [mix(p[1], e[1], f) + 0.012, mix(p[2], e[2], f) + 0.012]
        }
      for (let j = 0; j < rows; j++) {
        const y = y0 + ((j + 0.5) / rows) * (y1 - y0),
          r = at(y),
          e = (size * 0.46) / ((r[0] + r[1]) / 2)
        for (let i = 0; i < n; i++) {
          const t = ((i + (j % 2) / 2) / n) * 2 * PI,
            p = (a, v) => {
              const [rx, rz] = at(y + v)
              return [x + rx * cos(a), y + v, z - rz * sin(a)]
            }
          q.quad(p(t - e, 0), p(t, -size * 0.6), p(t + e, 0), p(t, size * 0.6), colors[(i + j * 2) % colors.length])
        }
      }
    }
    // stout white balusters between posts with buds, from p to e ([x, y, z]); it may climb
    function balusters(q, p, e, color, { h = 0.95, gap = 0.5, post = 3.4, first = true, last = true } = {}) {
      const d = [e[0] - p[0], e[1] - p[1], e[2] - p[2]],
        l = hypot(d[0], d[2]),
        t = atan2(-d[2], d[0]),
        n = max(1, Math.round(l / post)),
        at = (f, up = 0) => [p[0] + d[0] * f, p[1] + d[1] * f + up, p[2] + d[2] * f],
        [nx, nz] = [-d[2] / l, d[0] / l]
      for (const [y0, y1, w] of [[0, 0.14, 0.15], [h - 0.15, h, 0.14]])
        q.skin([0, 1].map((f) => [[-w, y0], [w, y0], [w, y1], [-w, y1]].map(([o, y]) => { const [a, b, c] = at(f, y); return [a - nx * o, b, c - nz * o] })), color)
      const m = Math.round(l / gap)
      for (let i = 1; i < m; i++) {
        if (Math.abs(((i / m) * n) % 1 - 0.5) > 0.5 - (0.24 * n) / l) continue
        const [x, y, z] = at(i / m)
        q.turned([[y + 0.13, 0.07], [y + h * 0.36, 0.125], [y + h * 0.62, 0.06], [y + h - 0.14, 0.09]].map(([a, r]) => [a, r, r, x, z]), color, 4)
      }
      for (let i = first ? 0 : 1; i <= (last ? n : n - 1); i++) {
        const [x, y, z] = at(i / n)
        q.box(x, y + h * 0.5, z, 0.34, h * 1.12 + 0.1, 0.34, color, t)
        q.turned([[y + h * 1.1, 0.24], [y + h * 1.18, 0.12], [y + h * 1.32, 0.19], [y + h * 1.5, 0.12], [y + h * 1.74, 0.015]].map(([a, r]) => [a, r, r, x, z]), color, 7)
      }
    }
    // The head of an old monk, sculpted: a skull whose surface rises and sinks at brow, eyes, nose, cheeks and mouth. About
    // half a unit high, its middle at y
    const MOULD = [
        // how far from the middle, how high (in half widths and half heights), how wide and how high, how far out
        [0.38, 0.19, 0.3, 0.08, 0.022], [0, 0.17, 0.14, 0.09, 0.01], [0.41, 0.02, 0.19, 0.11, -0.036], [0, 0, 0.1, 0.16, 0.022],
        [0, -0.13, 0.11, 0.12, 0.036], [0, -0.26, 0.14, 0.09, 0.058], [0.18, -0.28, 0.09, 0.07, 0.02], [0.62, -0.13, 0.2, 0.12, 0.02],
        [0.6, -0.46, 0.2, 0.18, -0.026], [0.37, -0.38, 0.06, 0.13, -0.013], [0, -0.46, 0.27, 0.045, 0.018], [0, -0.52, 0.32, 0.03, -0.01],
        [0, -0.585, 0.21, 0.05, 0.02], [0, -0.69, 0.2, 0.05, -0.01], [0, -0.85, 0.2, 0.1, 0.022],
      ],
      UP = [-0.99, -0.96, -0.9, -0.82, -0.74, -0.68, -0.63, -0.585, -0.52, -0.46, -0.4, -0.33, -0.26, -0.18, -0.1, -0.02, 0.06, 0.13, 0.2, 0.28, 0.34, 0.4, 0.46, 0.52, 0.6, 0.72, 0.84, 0.93, 0.985],
      ROUND = [0, 6, 12, 19, 27, 36, 46, 58, 74, 95, 125, 155]
    function visage(q, y, color) {
      const turns = [...ROUND, 180, ...ROUND.slice(1).map((d) => 360 - d).reverse()].map((d) => (d * PI) / 180)
      q.skin(UP.map((v) => {
        const r = Math.pow(1 - Math.pow(Math.abs(v), 2.5), 0.46),
          jaw = 1 - 0.27 * smoothstep(clamp((-0.18 - v) / 0.75, 0, 1)),
          lines = v > 0.3 && v < 0.55 ? (Math.round((v - 0.34) / 0.06) % 2 ? 0.005 : -0.005) : 0
        return turns.map((t) => {
          const u = r * jaw * sin(t),
            c = cos(t)
          let z = 0.21 * r * c * (c < 0 ? 1.08 : 1)
          if (c > 0) for (const [a, h, w, e, out] of MOULD) z += out * Math.exp(-(((Math.abs(u) - a) / w) ** 2) - ((v - h) / e) ** 2) * min(1, c * 3)
          if (c > 0.3) z += lines
          return [0.195 * u, y + 0.275 * v, 0.02 + z]
        })
      }), color)
      for (const s of [-1, 1]) {
        ball(q, s * 0.08, y + 0.006, 0.175, 0.036, 0xf2efe6, 8)
        ball(q, s * 0.078, y + 0.002, 0.2, 0.016, 0x0b0b0b, 6)
        // (long ears)
        q.limb([[s * 0.19, y + 0.07, 0.0, 0.03], [s * 0.222, y + 0.05, -0.03, 0.045], [s * 0.228, y - 0.04, -0.02, 0.05], [s * 0.212, y - 0.13, 0.01, 0.034], [s * 0.196, y - 0.18, 0.02, 0.012]], color, 7)
      }
    }
    // a monk who sits, his hands in his lap: about 1.5 high for k = 1. sash: the cloth over his left shoulder; n: how round
    function monk(q, x, y, z, k, turn, color, { sash, eye, n = 14 } = {}) {
      const m = Math.round(n * 0.6)
      q.at(x, y, z, k, turn)
      q.turned([[0, 0.86, 0.5], [0.12, 0.9, 0.53], [0.2, 0.78, 0.47]], color, n)
      for (const s of [-1, 1]) q.limb([[s * 0.12, 0.3, -0.05, 0.2], [s * 0.55, 0.27, 0.08, 0.2], [s * 0.84, 0.21, 0.22, 0.16], [s * 0.5, 0.19, 0.42, 0.14], [-s * 0.12, 0.2, 0.47, 0.1]], color, m)
      q.turned([[0.16, 0.48, 0.3], [0.38, 0.43, 0.3], [0.6, 0.42, 0.28], [0.75, 0.46, 0.26], [0.85, 0.44, 0.22], [0.92, 0.33, 0.18], [0.98, 0.17, 0.15], [1.03, 0.14, 0.15]], color, n)
      for (const s of [-1, 1]) q.limb([[s * 0.34, 0.83, 0, 0.11], [s * 0.45, 0.8, 0, 0.14], [s * 0.53, 0.68, 0, 0.14], [s * 0.56, 0.5, 0.05, 0.12], [s * 0.5, 0.4, 0.18, 0.11], [s * 0.34, 0.37, 0.32, 0.09], [s * 0.07, 0.35, 0.43, 0.075]], color, m)
      q.limb([[-0.17, 0.34, 0.45, 0.05], [0.17, 0.35, 0.46, 0.05]], color, min(6, m))
      // the head: bald, long ears
      if (eye) {
        q.turned([[0.9, 0.17, 0.16], [1, 0.135, 0.145], [1.1, 0.13, 0.14]], color, n)
        visage(q, 1.3, color)
        // (the seam of his robe runs across his chest to the right hip)
        q.limb([[0.24, 0.93, 0.15, 0.018], [0.06, 0.8, 0.26, 0.02], [-0.16, 0.62, 0.285, 0.02], [-0.33, 0.46, 0.25, 0.02], [-0.44, 0.36, 0.14, 0.018]], color, 6)
      } else q.turned([[0.95, 0.09, 0.11, 0, 0.04], [1.01, 0.14, 0.165, 0, 0.05], [1.1, 0.178, 0.195, 0, 0.045], [1.22, 0.195, 0.215, 0, 0.025], [1.35, 0.192, 0.212, 0, 0.005], [1.45, 0.145, 0.16], [1.515, 0.05, 0.055]], color, n)
      if (!eye) for (const s of [-1, 1]) {
        q.limb([[s * 0.19, 1.27, -0.01, 0.035], [s * 0.232, 1.19, -0.01, 0.05], [s * 0.2, 1.07, 0.01, 0.032]], color, min(6, m))
        q.limb([[s * 0.03, 1.265, 0.235, 0.016], [s * 0.125, 1.275, 0.205, 0.022]], color, 5)
      }
      if (!eye) {
        q.limb([[0, 1.24, 0.228, 0.022], [0, 1.15, 0.262, 0.036]], color, min(6, m))
        q.limb([[-0.07, 1.073, 0.222, 0.014], [0, 1.08, 0.235, 0.018], [0.07, 1.073, 0.222, 0.014]], color, 5)
      }
      // the folded cloth: over the left shoulder, down his chest and down his back
      if (sash) {
        q.skin([[0.14, 0.44, 0.905, 0.17], [0.12, 0.47, 0.76, 0.31], [0.03, 0.4, 0.56, 0.35], [-0.01, 0.34, 0.44, 0.4]].map(([a, b, Y, Z]) => [[a, Y, Z - 0.1], [a, Y, Z], [b, Y, Z - 0.03], [b, Y, Z - 0.12]].reverse()), sash)
        q.skin([[0.14, 0.44, 0.93, -0.12], [0.12, 0.46, 0.7, -0.31], [0.1, 0.42, 0.28, -0.35]].map(([a, b, Y, Z]) => [[a, Y, Z + 0.06], [a, Y, Z - 0.02], [b, Y, Z - 0.02], [b, Y, Z + 0.06]]), sash)
        q.skin([[0.13, 0.45, 0.9, 0.19], [0.13, 0.45, 0.985, 0.08], [0.13, 0.45, 0.975, -0.06], [0.13, 0.45, 0.93, -0.14]].map(([a, b, Y, Z]) => [[a, Y - 0.07, Z], [a, Y, Z], [b, Y - 0.03, Z], [b, Y - 0.09, Z]].reverse()), sash)
        q.limb([[-0.16, 0.24, 0.54, 0.03], [0.05, 0.19, 0.58, 0.03], [0.26, 0.24, 0.54, 0.03]], sash, 5)
      }
      q.at()
    }
    // ท้าวเวสสุวรรณ, the giant who keeps watch: about five metres for k = 1, both hands on his club; with four arms he lifts
    // a crystal ball and a wheel in the upper two
    function giant(q, x, y, z, k, turn, { skin: flesh, face = flesh, hands = face, cloth, trim = 0xd9a93a, second = 0xb5322a, arms = 2, mosaic }) {
      const at = nest(q, x, y, z, k, turn)
      at()
      const both2 = (fn) => [-1, 1].forEach(fn)
      both2((s) => {
        // shoes with turned-up toes, legs in wide trousers, the bands below the knees
        q.limb([[s * 0.5, 0.1, -0.16, 0.14], [s * 0.56, 0.11, 0.2, 0.15], [s * 0.62, 0.12, 0.5, 0.1], [s * 0.66, 0.3, 0.62, 0.02]], trim, 7)
        q.limb([[s * 0.5, 0.12, -0.04, 0.17], [s * 0.5, 0.7, -0.02, 0.21], [s * 0.47, 1.12, 0.04, 0.23]], flesh, 10)
        for (const h of [0.34, 1.02]) q.turned([[h, 0.235, 0.235, s * 0.5, -0.02], [h + 0.13, 0.25, 0.25, s * 0.495, 0]], trim, 10)
        q.limb([[s * 0.48, 1.06, 0.03, 0.36], [s * 0.44, 1.4, 0.06, 0.4], [s * 0.28, 1.95, 0.02, 0.4], [s * 0.18, 2.2, 0, 0.36]], cloth, 12)
        // the wings of cloth at the hips
        q.skin([[0.34, 2.12, 0.3], [0.9, 1.55, 0.16], [1.12, 1.2, 0.1], [1.34, 1.42, 0.02]].map(([a, b, w]) => [[s * a, b - w, -0.06], [s * a, b - w, 0.1], [s * a, b + w, 0.1], [s * a, b + w, -0.06]].reverse()).map((r) => (s > 0 ? r : r.reverse())), trim)
      })
      // the long cloth in front
      q.skin([[2.2, 0.2, 0.34], [1.5, 0.24, 0.42], [0.8, 0.3, 0.36]].map(([h, w, d]) => [[-w, h, d - 0.05], [-w, h, d + 0.03], [w, h, d + 0.03], [w, h, d - 0.05]].reverse()), second)
      q.turned([[2.1, 0.5, 0.38], [2.22, 0.55, 0.43], [2.36, 0.5, 0.38]], trim, 14)
      // the body in its armour
      q.turned([[2.3, 0.44, 0.33], [2.62, 0.47, 0.35], [2.95, 0.6, 0.4], [3.22, 0.6, 0.36], [3.36, 0.34, 0.26], [3.44, 0.2, 0.2], [3.56, 0.18, 0.19]], cloth, 14)
      q.turned([[3.24, 0.5, 0.42], [3.34, 0.4, 0.34], [3.42, 0.24, 0.24]], trim, 14)
      for (const [h, r] of [[2.52, 0.49], [2.84, 0.585]]) q.turned([[h, r, r * 0.74], [h + 0.06, r + 0.01, r * 0.74 + 0.01]], trim, 14)
      both2((s) => {
        // the shoulders' points, and the two arms that hold the club
        q.limb([[s * 0.5, 3.24, 0, 0.2], [s * 0.78, 3.3, 0, 0.13], [s * 0.98, 3.46, 0, 0.015]], trim, 6, 0.6)
        const free = arms > 2 && s > 0 // (with four arms one of these holds a trident)
        q.limb([[s * 0.58, 3.14, 0.02, 0.2], [s * (free ? 0.98 : 0.82), 2.86, 0.12, 0.17], [s * (free ? 1.02 : 0.78), 2.56, 0.26, 0.15], ...(free ? [[0.74, 2.42, 0.5, 0.11]] : [[s * 0.42, 2.72, 0.55, 0.12], [s * 0.1, 2.84, 0.66, 0.1]])], flesh, 9)
        q.turned([[2.84, 0.2, 0.2, s * 0.81, 0.13], [2.96, 0.215, 0.215, s * 0.76, 0.09]], trim, 9)
        ball(q, free ? 0.7 : s * 0.06, free ? 2.42 : 2.84 + s * 0.1, free ? 0.56 : 0.7, 0.13, hands, 8)
        if (free) {
          q.limb([[0.7, 2.1, 0.56, 0.035], [0.72, 3.2, 0.52, 0.03]], 0xd6a63c, 6)
          for (const [a, r] of [[0, 1], [-0.17, 0.8], [0.17, 0.8]]) q.limb([[0.72 + a * 0.3, 3.16, 0.52, 0.03], [0.72 + a, 3.34, 0.52, 0.035], [0.72 + a * 1.05, 3.34 + 0.62 * r, 0.5, 0.006]], 0xdfe4e6, 5)
        }
        if (arms < 4) return
        q.limb([[s * 0.56, 3.2, -0.05, 0.19], [s * 1.0, 3.28, -0.02, 0.16], [s * 1.22, 3.6, 0.04, 0.13], [s * 1.26, 4.0, 0.1, 0.1]], flesh, 9)
        q.turned([[3.72, 0.15, 0.15, s * 1.235, 0.06], [3.84, 0.15, 0.15, s * 1.245, 0.08]], trim, 9)
        ball(q, s * 1.26, 4.08, 0.1, 0.12, flesh, 7)
      })
      // (his clothes are set with small pieces of coloured glass)
      if (mosaic) {
        both2((s) => scales(q, s * 0.46, 0.05, [[1.1, 0.37, 0.37], [1.4, 0.41, 0.41], [1.9, 0.4, 0.4]], 15, 0.15, mosaic))
        scales(q, 0, 0, [[2.38, 0.45, 0.34], [2.62, 0.47, 0.35], [2.95, 0.6, 0.4], [3.2, 0.6, 0.36]], 20, 0.15, mosaic)
      }
      // the club: from the ground up to his chin
      q.turned([[0.12, 0.13, 0.13, 0, 0.72], [0.5, 0.12, 0.12, 0, 0.72], [2.0, 0.1, 0.1, 0, 0.72], [2.6, 0.085, 0.085, 0, 0.72], [3.2, 0.1, 0.1, 0, 0.72], [3.42, 0.14, 0.14, 0, 0.72], [3.6, 0.02, 0.02, 0, 0.72]], second, 9)
      for (const h of [0.5, 0.95, 1.4, 1.85, 3.1]) q.turned([[h, 0.145, 0.145, 0, 0.72], [h + 0.08, 0.145, 0.145, 0, 0.72]], trim, 9)
      if (arms > 2) {
        ball(q, -1.26, 4.33, 0.1, 0.16, 0xeef3f6, 10)
        q.at(x, y, z, k, turn)
        q.plate(1.26, 4.4, 0.06, 0.27, 0.07, 0xc9ced2, 14)
        q.plate(1.26, 4.4, 0.05, 0.13, 0.1, trim, 10)
      }
      // the face: bulging eyes, a broad nose, teeth and tusks
      q.turned([[3.5, 0.2, 0.22, 0, 0.03], [3.62, 0.29, 0.31, 0, 0.05], [3.8, 0.32, 0.34, 0, 0.04], [4.0, 0.31, 0.32, 0, 0.02], [4.12, 0.27, 0.28]], face, 14)
      both2((s) => {
        ball(q, s * 0.13, 3.92, 0.31, 0.085, 0xf7f4ea, 8)
        ball(q, s * 0.13, 3.91, 0.375, 0.038, 0x15100c, 6)
        q.limb([[s * 0.04, 4.0, 0.36, 0.03], [s * 0.15, 4.07, 0.33, 0.04], [s * 0.29, 4.02, 0.2, 0.015]], trim, 5)
        q.limb([[s * 0.2, 3.66, 0.3, 0.03], [s * 0.22, 3.76, 0.33, 0.008]], 0xf7f4ea, 5)
        q.skin([[0.29, 3.62, 0.1], [0.42, 3.86, 0.2], [0.4, 4.16, 0.06]].map(([a, b, w]) => [[s * a, b - w, -0.04], [s * a, b - w, 0.06], [s * a, b + w, 0.06], [s * a, b + w, -0.04]].reverse()).map((r) => (s > 0 ? r : r.reverse())), trim)
      })
      ball(q, 0, 3.81, 0.38, 0.085, face, 8)
      q.limb([[-0.17, 3.69, 0.29, 0.03], [0, 3.66, 0.36, 0.045], [0.17, 3.69, 0.29, 0.03]], 0x7a1512, 6)
      for (let i = -2; i <= 2; i++) q.box(i * 0.05, 3.675, 0.395 - Math.abs(i) * 0.018, 0.035, 0.05, 0.03, 0xf7f4ea)
      // the crown
      q.turned([[4.06, 0.33, 0.34], [4.16, 0.35, 0.36], [4.22, 0.29, 0.3], [4.3, 0.31, 0.32], [4.38, 0.24, 0.25], [4.48, 0.26, 0.27], [4.56, 0.17, 0.18], [4.66, 0.19, 0.2], [4.76, 0.1, 0.11], [5.25, 0.012, 0.012]], trim, 12)
      q.at()
    }
    return {
      // ---- พระโพธิสัตว์กวนอิมนครหาดใหญ่: an eight-sided hall on a terrace in the slope, a second terrace on its roof, and there,
      // on a drum with rows of small images of her, a pillar with a dragon round it and a lotus, she of white jade: about 20 m ----
      guanyin(g, ink, b, s, { place, hull, level, shut, hold }) {
        const jade = 0xf4f5ef,
          shade = 0xe2e6dc,
          deep = 0xb6bfb0,
          stone = 0xe6e2d7,
          grey = 0xadb0aa,
          red = 0xa62a20,
          gold = 0xe0a834,
          white = 0xf6f5f0,
          tiles = [0x2f7d5b, 0x286e50],
          F = 1.5, // the floor of the lower terrace, over the ground in the middle
          R = 14.6,
          ap = cos(PI / 8),
          low = min(...around(R, 0).map(([u, , w]) => level(u, w)), level(-6, 17), level(6, 17)) - 1.2
        hull.turned([[low, R], [F - 0.4, R]], grey, 8)
        hull.turned([[F - 0.4, R + 0.22], [F, R + 0.22]], stone, 8)
        block(hull, -6.4, 6.4, low, F - 0.4, 12, 16.9, grey)
        block(hull, -6.6, 6.6, F - 0.4, F + 0.01, 12, 17.1, stone)
        const foot = down(g, -3.2, 3.2, 17.1, F, level, [0xcfcabd, 0xc4bfb2])
        cheeks(g, -3.2, 3.2, 17.1, F, foot, white)
        const V = around(13.9, F),
          rail = (p, q, o) => g.railing(p, q, white, { h: 1.02, post: 2.3, bars: 0.62, thick: 0.17, ...o })
        V.forEach((p, i) => {
          const q = V[(i + 1) % 8],
            on = (f) => p.map((v, k) => mix(v, q[k], f))
          if (i === 5) return
          // (where the dragon's stairs arrive there is a gap)
          if (i === 3) return void (rail(p, on(0.34)), rail(on(0.66), q))
          rail(p, q)
        })
        for (const t of [-1, 1]) {
          rail([t * 5.32, F, 12.84], [t * 6.2, F, 13.1])
          rail([t * 6.2, F, 13.1], [t * 6.2, F, 16.8])
          rail(t < 0 ? [-6.2, F, 16.8] : [3.6, F, 16.8], t < 0 ? [-3.6, F, 16.8] : [6.2, F, 16.8])
          lion(g, t * 3.5, F + 0.02, 16.4, 0.9, 0xd9d8ce, 0xb9bab0)
        }
        // the hall: red columns at the corners, a painted beam, a door in front and carved panels on the other sides
        const H = F + 4.7,
          r = 11.4,
          face = r * ap
        hull.turned([[F, r + 0.35], [F + 0.55, r + 0.35]], 0x8f938d, 8)
        hull.turned([[F + 0.5, r], [H, r]], 0xf0e9da, 8)
        hull.turned([[H - 0.8, r + 0.14], [H - 0.1, r + 0.14]], red, 8)
        hull.turned([[H - 0.16, r + 0.2], [H - 0.04, r + 0.2]], gold, 8)
        for (const [u, , w] of around(r + 0.2, 0)) {
          hull.turned([[F + 0.5, 0.52], [F + 0.7, 0.4], [F + 0.78, 0.36], [H - 0.75, 0.33]].map(([y, q]) => [y, q, q, u, w]), red, 10)
          g.turned([[F + 0.62, 0.56], [F + 0.74, 0.44]].map(([y, q]) => [y, q, q, u, w]), 0xcfcabd, 10)
        }
        for (let q = 0; q < 8; q++) {
          g.at(0, 0, 0, 1, (q / 8) * 2 * PI)
          if (!q) {
            block(g, -2.25, 2.25, F, F + 3.45, face - 0.05, face + 0.14, gold)
            for (const t of [-1, 1]) {
              block(g, t * 0.04, t * 2, F + 0.06, F + 3.2, face + 0.1, face + 0.22, 0x8e1f18)
              for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) g.box(t * (0.4 + j * 0.6), F + 0.6 + i * 0.68, face + 0.24, 0.13, 0.13, 0.08, gold)
              g.plate(t * 0.34, F + 1.55, face + 0.22, 0.12, 0.05, 0xf0cf70, 8)
              // a red lantern on each side
              g.turned([[2.5, 0.12], [2.6, 0.26], [2.9, 0.36], [3.2, 0.26], [3.3, 0.12]].map(([y, k]) => [F + y, k, k, t * 3, face + 0.55]), 0xd0281f, 10)
              g.box(t * 3, F + 3.55, face + 0.55, 0.03, 0.5, 0.03, 0x3a3a3a)
              g.box(t * 3, F + 2.3, face + 0.55, 0.07, 0.4, 0.07, gold)
            }
          } else {
            block(g, -3.1, 3.1, F + 0.9, F + 3.45, face - 0.02, face + 0.05, 0xb9a57c)
            block(g, -2.95, 2.95, F + 1.05, F + 3.3, face + 0.03, face + 0.08, 0xd5dacd)
            // clouds and a round window in the relief
            g.plate(0, F + 2.18, face + 0.08, 0.95, 0.05, 0xb9a57c, 16)
            g.plate(0, F + 2.18, face + 0.1, 0.82, 0.05, 0x54665c, 16)
            for (const t of [-0.4, 0, 0.4]) g.box(t, F + 2.18, face + 0.17, 0.05, 1.5 - Math.abs(t), 0.04, 0xb9a57c)
            for (const t of [-0.4, 0, 0.4]) g.box(0, F + 2.18 + t, face + 0.17, 1.5 - Math.abs(t), 0.05, 0.04, 0xb9a57c)
            for (const t of [-1, 1]) for (const [u, v, k] of [[1.5, 1.5, 0.3], [1.95, 1.7, 0.38], [2.4, 1.48, 0.28], [1.7, 2.75, 0.3], [2.2, 2.9, 0.34]]) g.plate(t * u, F + v, face + 0.08, k, 0.06, 0xe9ece2, 9)
          }
        }
        g.at()
        ink.words('carve', '觀音菩薩', 0, H - 0.72, (r + 0.14) * ap, 0.5, 0xf3cf62, { deep: 0.05 })
        const Y = H + 1.05 // the floor of the upper terrace
        skirt(hull, 8, 14.2, H - 0.3, 10.9, Y - 0.05, { lift: 0.55, tiles, rim: 0xc9a24a, m: 8, horns: 0.8 })
        hull.turned([[H, 10.95], [Y, 10.95]], stone, 8)
        around(10.5, Y).forEach((p, i, all) => rail(p, all[(i + 1) % 8], { h: 0.95, bars: 0.7 }))
        // her name on the front of it
        const f2 = 10.95 * ap
        block(hull, -4.3, 4.3, Y - 0.1, Y + 1.75, f2 - 0.05, f2 + 0.16, gold)
        block(hull, -4.15, 4.15, Y + 0.05, Y + 1.62, f2 + 0.1, f2 + 0.2, red)
        title(ink, 'book', s.text, 0, Y + 0.12, Y + 1.56, f2 + 0.22, 7.6, 0xf6dd86, { most: 0.62 })
        // the drum with the small images in their niches
        const rd = 4.6,
          D = Y + 1.5,
          fd = rd * ap
        hull.turned([[Y, rd + 0.25], [Y + 0.2, rd + 0.25]], 0xcfd3c8, 8)
        hull.turned([[Y + 0.1, rd], [D, rd]], 0xe3e6dd, 8)
        hull.turned([[D, rd + 0.3], [D + 0.25, rd + 0.3]], white, 8)
        for (let q = 0; q < 8; q++) {
          g.at(0, 0, 0, 1, (q / 8) * 2 * PI)
          for (let i = 0; i < 4; i++) {
            const u = (i - 1.5) * 0.78
            block(g, u - 0.3, u + 0.3, Y + 0.32, D - 0.14, fd - 0.02, fd + 0.03, 0x8d978b)
            g.turned([[0.36, 0.17, 0.1], [0.5, 0.13, 0.08], [0.82, 0.14, 0.08], [0.98, 0.07, 0.07], [1.12, 0.09, 0.08], [1.24, 0.02, 0.02]].map(([y, a, c]) => [Y + y, a, c, u, fd + 0.05]), jade, 6)
          }
        }
        g.at()
        // the pillar and the dragon that winds round it
        const P = D + 0.25,
          Q = P + 2.6
        hull.turned([[P, 1.75], [P + 0.25, 1.75], [P + 0.3, 1.45], [Q, 1.3]], 0xd6dbd0, 16)
        const coil = Array.from({ length: 34 }, (_, i) => {
          const t = i / 33,
            a = -PI / 2 - t * 2.4 * 2 * PI
          return [(1.72 - 0.16 * t) * cos(a), P + 0.35 + t * 2.1, (1.72 - 0.16 * t) * sin(a), 0.16 + 0.17 * min(1, t * 4)]
        }).reverse()
        hull.limb(coil, 0xc3d2c0, 7)
        coil.forEach(([x, y, z, k], i) => i % 2 && g.limb([[x * 1.12, y + k * 0.7, z * 1.12, 0.07], [x * 1.24, y + k + 0.16, z * 1.24, 0.01]], 0xe9ece2, 4))
        {
          const [x, y, z] = coil[0],
            t = atan2(x, z)
          hull.at(x, y, z, 1, t)
          hull.limb([[0, 0, -0.1, 0.34], [0, 0.12, 0.35, 0.38], [0, 0.1, 0.8, 0.26], [0, 0.06, 1.05, 0.2]], 0xc3d2c0, 8)
          hull.limb([[0, -0.2, 0.2, 0.22], [0, -0.3, 0.85, 0.12]], 0xb2c4b0, 6, 0.6)
          for (const k of [-1, 1]) hull.limb([[k * 0.2, 0.4, 0.15, 0.09], [k * 0.34, 0.75, -0.25, 0.05], [k * 0.3, 0.95, -0.6, 0.02]], 0xe9ece2, 5)
          hull.at()
        }
        // the lotus, and she on it
        const L = (list, color, wave) => hull.turned(list.map(([y, k]) => [Q + y, k]), color, 48, wave)
        L([[-0.05, 1.4], [0.35, 2.2], [0.7, 2.36], [0.92, 2.1], [0.98, 1.6]], shade, (t) => 1 + 0.07 * Math.abs(sin(t * 8)))
        L([[0.6, 1.7], [0.98, 2.12], [1.2, 2.04], [1.22, 0.4]], white, (t) => 1 + 0.06 * Math.abs(cos(t * 8)))
        hull.at(0, Q + 1.2, 0, 0.94)
        merciful(hull, jade, shade, deep, 0xd8b560)
        hull.at()
        for (const [u, c, d] of [[-3.7, 0xe2b244, 0x6b4a18], [3.7, 0xcfe4d3, 0x7f9a86]]) {
          block(g, u - 0.8, u + 0.8, Y, Y + 0.7, 5.7, 7.3, 0xcfd3c8)
          child(g, u, Y + 0.7, 6.5, 1.35, c, d)
        }
        for (const q of [1, 2, 3, 5, 6, 7]) general(g, 8.9 * sin((q / 8) * 2 * PI), Y, 8.9 * cos((q / 8) * 2 * PI), 0.95, (q / 8) * 2 * PI, 0xdcddd4, 0xb99a4e)
        // before the door: the urn, กวนอู, and at the foot of the stairs the laughing one
        censer(g, 0, F, 14.4, 1.15)
        joss(place, 0, F + 1.75, 14.4)
        guanYu(g, -5, F, 14.9, 1.55)
        laughing(g, 6.4, level(6.4, 20.5) + 0.35, 20.3, 1, 0.1)
        for (const t of [-1, 1]) {
          // plants in pots beside the door
          g.turned([[F, 0.3], [F + 0.5, 0.42], [F + 0.55, 0.38]].map(([y, k]) => [y, k, k, t * 3.66, 11.16]), 0x2f5f9a, 9)
          for (const [u, v, k] of [[0, 1, 0.45], [-0.22, 1.35, 0.3], [0.2, 1.5, 0.3]]) ball(g, t * 3.66 + u, F + v, 11.16, k, 0x3f7a3c, 6)
        }
        shut(around(R + 0.2, 0).map(([u, , w]) => [u, w]), F)
        hold(-6.6, 6.6, 12, foot[0], F)
        hold(4.9, 7.9, 19.2, 21.5, 3)
      },

      // ---- the dragon beside it: you walk into its mouth, and the way up to the terrace lies between the sides of its back ----
      dragon(g, ink, b, s, { hull, level, shut }) {
        const green = [0x2f8a5a, 0x3b9d69],
          inner = 0x58a878,
          belly = [0xe7cf8a, 0xd9bd72],
          gold = 0xe0a834,
          red = 0xd2412a
        const [x0, z0] = s.at,
          local = ([x, z]) => [(x - x0) * MPU, (z - z0) * MPU],
          way = new T.CatmullRomCurve3(s.way.map((p) => new T.Vector3(local(p)[0], 0, local(p)[1])), false, 'catmullrom', 0.5),
          long = way.getLength(),
          y0 = level(0, 0) + 0.12,
          y1 = level(...local(s.top)) + s.top[2],
          n = Math.round((y1 - y0) / 0.165),
          at = Array.from({ length: n + 1 }, (_, i) => {
            const p = way.getPointAt(i / n),
              d = way.getTangentAt(i / n)
            return { x: p.x, z: p.z, dx: d.x, dz: d.z, y: y0 + ((y1 - y0) * i) / n }
          })
        // o to the right as you go up
        const spot = (p, o, y) => [p.x - p.dz * o, y, p.z + p.dx * o]
        for (let i = 0; i < n; i++) {
          const p = at[i],
            q = at[i + 1],
            c = i % 2 ? 0xd8d2c4 : 0xcbc5b7
          g.quad(spot(p, -1.2, q.y), spot(p, 1.2, q.y), spot(q, 1.2, q.y), spot(q, -1.2, q.y), c)
          g.quad(spot(p, -1.2, p.y - 0.1), spot(p, 1.2, p.y - 0.1), spot(p, 1.2, q.y), spot(p, -1.2, q.y), 0xb9b3a5)
        }
        // the two sides, in ribs
        const ribs = Math.round(long / 0.9),
          rib = Array.from({ length: ribs + 1 }, (_, i) => {
            const j = (i / ribs) * n,
              k = min(n - 1, Math.floor(j)),
              f = j - k,
              [p, q] = [at[k], at[k + 1]]
            return { x: mix(p.x, q.x, f), z: mix(p.z, q.z, f), dx: mix(p.dx, q.dx, f), dz: mix(p.dz, q.dz, f), y: mix(p.y, q.y, f) }
          })
        for (const t of [-1, 1]) {
          const cut = (p, i) => {
            const swell = 1 + 0.06 * sin(i * 0.7),
              ground = level(...[p.x - p.dz * t * 2, p.z + p.dx * t * 2]) - 0.5
            return [[1.18, -0.5], [1.2, 1], [1.42, 1.38], [1.75, 1.2], [2.12 * swell, 0.35], [2.1 * swell, -0.45], [1.8, -1.05], [1.75, min(-1.1, ground - p.y)]].map(([o, y]) => spot(p, t * o, p.y + y))
          }
          const color = (k, i) => (k === 0 ? inner : k < 3 ? gold : k < 5 ? green[(i + k) % 2] : k === 5 ? belly[i % 2] : 0xa9aba3)
          for (let i = 0; i < ribs; i++) {
            const [p, q] = [cut(rib[i], i), cut(rib[i + 1], i + 1)]
            for (let k = 0; k < 7; k++) {
              const to = k > 2 || k === 0 ? g : hull
              if (t > 0) to.quad(p[k], p[k + 1], q[k + 1], q[k], color(k, i))
              else to.quad(q[k], q[k + 1], p[k + 1], p[k], color(k, i))
            }
            if (i % 2) {
              const [o, y] = [1.48, 1.3],
                [u, , w] = spot(rib[i], t * o, 0)
              g.limb([[u, rib[i].y + y, w, 0.24], [u + rib[i].dx * 0.3, rib[i].y + y + 0.34, w + rib[i].dz * 0.3, 0.15], [u + rib[i].dx * 0.7, rib[i].y + y + 0.62, w + rib[i].dz * 0.7, 0.02]], i % 4 > 1 ? red : 0xe8873a, 5, 0.5)
            }
          }
          // the end of the side at the top
          const e = cut(rib[ribs], ribs)
          for (let k = 1; k < 6; k++) t > 0 ? g.tri(e[0], e[k], e[k + 1], green[1]) : g.tri(e[0], e[k + 1], e[k], green[1])
          // its legs, with golden claws
          for (const i of [3, Math.round(ribs * 0.62)]) {
            const p = rib[i],
              leg = [[2, 0, 0.5], [2.9, 0.1, 0.4], [3.1, -0.9, 0.3]].map(([o, y, k]) => [...spot(p, t * o, p.y + y), k]),
              [u, , w] = spot(p, t * 3.3, 0),
              ground = level(u, w)
            leg.push([u, ground + 0.15, w, 0.26])
            hull.limb(leg, green[0], 7)
            for (const d of [-0.5, 0, 0.5]) g.limb([[u, ground + 0.16, w, 0.15], [u - p.dz * t * 0.5 + p.dx * d, ground + 0.14, w + p.dx * t * 0.5 + p.dz * d, 0.1], [u - p.dz * t * 0.8 + p.dx * d * 1.3, ground + 0.02, w + p.dx * t * 0.8 + p.dz * d * 1.3, 0.02]], gold, 5)
          }
        }
        // ---- the head: z now runs out of the mouth ----
        const turn = atan2(-at[0].dx, -at[0].dz)
        const both2 = (f) => [hull, g].forEach(f)
        both2((q) => q.at(at[0].x, y0, at[0].z, 1, turn))
        // the lower jaw and the tongue you walk in on
        hull.skin([[-0.3, 2.2, 0], [1.2, 2.05, -0.02], [2.6, 1.7, -0.08], [3.5, 1.2, -0.14]].map(([z, w, y]) => [[w, y - 1.2, z], [w, y, z], [-w, y, z], [-w, y - 1.2, z]]), green[0])
        // (it hangs out of it down to the ground: that is how you get up)
        const tongue = [[-0.3, 1.15, 0.05], [2.6, 0.95, -0.02], [3.3, 0.85, -0.07]],
          below = (z) => level(at[0].x - at[0].dx * z, at[0].z - at[0].dz * z) - y0
        for (let z = 3.3, y = -0.07; z < 14 && y > below(z) + 0.01; ) {
          z += 0.4
          y = max(y - 0.13, below(z) - 0.02)
          tongue.push([z, 0.85, y])
        }
        const tip = tongue.at(-1)
        tongue.push([tip[0] + 0.4, 0.6, below(tip[0] + 0.4) + 0.02], [tip[0] + 0.7, 0.25, below(tip[0] + 0.7)])
        g.skin(tongue.map(([z, w, y]) => [[w, y - 0.3, z], [w, y, z], [-w, y, z], [-w, y - 0.3, z]]), 0xc8443a)
        // (its teeth stand at both sides of the way)
        const tooth = (q, x, y, z, k, up) => q.limb([[x, y, z, 0.15 * k], [x * 0.98, y + up * 0.3 * k, z + 0.02, 0.11 * k], [x * 0.94, y + up * 0.62 * k, z + 0.08, 0.01]], 0xf7f3e4, 6)
        for (const t of [-1, 1]) for (const [x, z, k] of [[1.85, 0.9, 0.7], [1.78, 1.5, 0.75], [1.62, 2.1, 0.8], [1.45, 2.7, 1.15]]) tooth(g, t * x, 0, z, k, 1)
        // the upper one and the skull: arches one behind the other, so high that one's head stays clear on the way down the steps
        both2((q) => q.at(at[0].x, y0 + 0.7, at[0].z, 1, turn))
        for (const t of [-1, 1]) for (const [x, z, y, k] of [[1.95, 0.9, 2, 0.8], [1.8, 1.5, 2.15, 0.8], [1.6, 2.2, 2.3, 0.8], [1.42, 3, 2.46, 1.3], [0.9, 3.85, 2.68, 0.8]]) tooth(g, t * x, y, z, k, -1)
        const arches = [[-1.3, 2.35, 3.8, 1.3, 2.6, -1.7], [-0.3, 2.55, 4.5, 1.4, 2.7, -1.7], [0.5, 2.5, 4.75, 1.45, 2.75, -0.5], [0.75, 2.45, 4.75, 1.5, 2.8, 1.5], [1.7, 2.1, 4.1, 1.45, 2.8, 2], [2.7, 1.8, 3.75, 1.3, 2.8, 2.3], [3.6, 1.6, 3.85, 1.1, 2.85, 2.5], [4.1, 1.15, 3.6, 0.85, 2.9, 2.7]],
          N = 9,
          arch = ([z, W, H, w, h, e]) => [
            ...Array.from({ length: N }, (_, i) => [W * cos((i / (N - 1)) * PI), e + (H - e) * sin((i / (N - 1)) * PI) ** 0.75, z]),
            ...Array.from({ length: N }, (_, i) => [-w * cos((i / (N - 1)) * PI), e + max(0.05, h - e) * sin((i / (N - 1)) * PI) ** 0.6, z]),
          ]
        const A = arches.map(arch)
        for (let j = 0; j + 1 < A.length; j++)
          for (let i = 0; i < 2 * N; i++) {
            const m = (i + 1) % (2 * N)
            hull.quad(A[j][i], A[j][m], A[j + 1][m], A[j + 1][i], i < N - 1 ? (i < 1 || i > N - 3 ? belly[j % 2] : green[(i + j) % 2]) : 0xb8402f)
          }
        for (const [ring, out] of [[A.at(-1), 1], [A[0], 0]])
          for (let i = 0; i + 1 < N; i++) {
            const q = [ring[i], ring[i + 1], ring[2 * N - 2 - i], ring[2 * N - 1 - i]]
            hull.quad(...(out ? q : q.reverse()), green[1])
          }
        for (const t of [-1, 1]) {
          hull.limb([[t * 0.5, 3.75, 2.7, 0.16], [t * 0.62, 3.95, 3.35, 0.27], [t * 0.6, 3.8, 3.85, 0.25], [t * 0.5, 3.55, 4.08, 0.1]], green[1], 9)
          g.limb([[t * 0.74, 3.72, 3.98, 0.08], [t * 0.78, 3.7, 4.05, 0.05]], 0x20452f, 7)
          // eyes under golden brows
          ball(hull, t * 1.45, 4.25, 1.35, 0.5, 0xf8f6ee, 11)
          ball(g, t * 1.58, 4.27, 1.7, 0.24, 0x17191a, 8)
          hull.limb([[t * 0.75, 4.6, 1.6, 0.1], [t * 1.35, 4.92, 1.45, 0.17], [t * 2.05, 4.7, 0.9, 0.12], [t * 2.5, 5.05, 0.3, 0.03]], gold, 6)
          // horns, ears, whiskers
          hull.limb([[t * 0.85, 4.6, 0.1, 0.26], [t * 1.15, 5.5, -0.7, 0.2], [t * 1.05, 6.2, -1.7, 0.15], [t * 1.5, 7, -2.4, 0.03]], 0xe9d9a8, 7)
          hull.limb([[t * 1.12, 5.9, -1.2, 0.13], [t * 1.75, 6.4, -1.2, 0.03]], 0xe9d9a8, 5)
          hull.limb([[t * 2.2, 3.9, 0.1, 0.2], [t * 2.9, 4.3, -0.5, 0.26], [t * 3.3, 4.5, -1.2, 0.03]], green[1], 6, 0.4)
          hull.limb([[t * 1.3, 3.1, 3.7, 0.1], [t * 2.3, 3.4, 3.9, 0.08], [t * 3.1, 2.7, 3.3, 0.06], [t * 3.7, 3.1, 2.4, 0.02]], gold, 5)
          for (const [y, o] of [[0.6, 0.5], [1.3, 0.8], [2, 0.6]]) hull.limb([[t * 2.3, y, -0.6, 0.28], [t * (2.7 + o * 0.3), y + 0.1, -1.1, 0.2], [t * (2.9 + o), y + 0.5, -1.9, 0.02]], y > 1 ? red : 0xe8873a, 5, 0.6)
        }
        // the mane, like flames
        for (let i = 0; i < 9; i++) {
          const f = (0.12 + (0.76 * i) / 8) * PI,
            [u, v] = [cos(f), sin(f)]
          hull.limb([[2.25 * u, 0.6 + 3.2 * v, -1, 0.34], [2.7 * u, 0.6 + 3.9 * v, -1.7, 0.24], [2.9 * u, 0.6 + 4.6 * v, -2.7, 0.02]], i % 2 ? red : 0xe8873a, 5, 0.6)
        }
        both2((q) => q.at())
        // (no car drives through it)
        for (let i = 0; i + 1 < rib.length; i += 3) {
          const [p, q] = [rib[i], rib[min(ribs, i + 3)]]
          shut([[p, -2.1], [p, 2.1], [q, 2.1], [q, -2.1]].map(([m, o]) => [m.x - m.dz * o, m.z + m.dx * o]), p.y + 1)
        }
      },

      // ---- ท้าวมหาพรหม: a round terrace over the slope, his pavilion with the many-storeyed roof in the middle, the elephant
      // with the three heads beside it and the small ones people bring him, and the hall one comes in by ----
      brahma(g, ink, b, s, { place, hull, level, hold, shut }) {
        const white = 0xf3f1ea,
          grey = 0xb3b0a6,
          gold = 0xe2a92f,
          bright = 0xf2c84e,
          shade = 0xc08a22,
          teal = 0x2c7f86,
          wine = 0x7a1f1a,
          tiles = [0xc8561f, 0xb54b1a],
          F = s.up ?? 1.9,
          disc = around(12.6, 0, 20),
          low = min(...disc.map(([u, , w]) => level(u, w)), level(-11, 32), level(10, 32), level(10, 19)) - 1.2
        // the terrace: round, a way, a court
        hull.turned([[low, 12.6], [F - 0.3, 12.6]], grey, 20)
        hull.turned([[F - 0.3, 12.8], [F, 12.8]], white, 20)
        g.turned([[F, 12.2], [F + 0.05, 12.2]], 0xb98a6c, 20)
        block(hull, -5, 5, low, F + 0.01, 10, 20, grey)
        block(hull, -11.3, 10.2, low, F + 0.02, 18, 32.6, grey)
        g.box(0, F + 0.04, 15.2, 9.4, 0.05, 7, 0xb98a6c)
        g.box(-0.55, F + 0.05, 25.3, 21, 0.05, 14, 0xa9a49a)
        for (let i = -6; i <= 6; i++) {
          const u = i * 1.9,
            half = Math.sqrt(12 ** 2 - u * u)
          g.box(u, F + 0.052, 0, 0.05, 0.012, 2 * half, 0x8f6750)
          g.box(0, F + 0.052, u, 2 * half, 0.012, 0.05, 0x8f6750)
          g.box(i * 1.6 - 0.55, F + 0.077, 25.3, 0.05, 0.012, 14, 0x85817a)
          if (Math.abs(i) < 5) g.box(-0.55, F + 0.077, 25.3 + i * 1.6, 21, 0.012, 0.05, 0x85817a)
        }
        const rail = (p, q) => g.railing(p, q, white, { h: 0.95, post: 2, bars: 0.6, thick: 0.15 })
        disc.forEach(([u, , w], i) => {
          const [p, , q] = disc[(i + 1) % 20]
          if (max(w, q) > 11.4 && Math.abs(u + p) < 9) return
          rail([u * 0.975, F, w * 0.975], [p * 0.975, F, q * 0.975])
        })
        for (const t of [-1, 1]) rail([t * 4.8, F, 11.8], [t * 4.8, F, 18])
        rail([-11.1, F, 18.2], [-5, F, 18.2])
        rail([5, F, 18.2], [10, F, 18.2])
        rail([-11.1, F, 24], [-11.1, F, 18.3])
        // stairs: in front of the hall, and at the side towards the cable car
        const a = down(g, -2.6, 2.6, 32.6, F, level, [0xcfcabd, 0xc4bfb2])
        cheeks(g, -2.6, 2.6, 32.6, F, a, white)
        {
          const side = (u, w) => level(10.2 + w, 21.6 - u)
          g.at(10.2, 0, 21.6, 1, PI / 2)
          const e = down(g, -1.8, 1.8, 0, F, side, [0xcfcabd, 0xc4bfb2])
          cheeks(g, -1.8, 1.8, 0, F, e, white)
          g.at()
          hold(10, 10.4 + e[0], 19.6, 23.6, F)
        }
        // the pavilion
        for (const [i, k] of [[0, 4.3], [1, 3.95], [2, 3.6]]) block(hull, -k, k, F + i * 0.17, F + (i + 1) * 0.17, -k, k, i % 2 ? 0xd9d3c4 : white)
        const B = F + 0.51
        for (const u of [-2.7, 2.7]) for (const w of [-2.7, 2.7]) {
          block(hull, u - 0.42, u + 0.42, B, B + 0.5, w - 0.42, w + 0.42, white)
          block(hull, u - 0.28, u + 0.28, B + 0.5, B + 4.4, w - 0.28, w + 0.28, gold)
          for (let i = 0; i < 7; i++) block(g, u - 0.3, u + 0.3, B + 0.75 + i * 0.5, B + 0.93 + i * 0.5, w - 0.3, w + 0.3, i % 2 ? teal : wine)
          hull.turned([[B + 4.2, 0.3], [B + 4.5, 0.5], [B + 4.6, 0.5]].map(([y, k]) => [y, k, k, u, w]), bright, 8)
        }
        for (const t of [-1, 1]) {
          block(hull, -3.15, 3.15, B + 4.5, B + 4.95, t * 2.7 - 0.28, t * 2.7 + 0.28, gold)
          block(hull, t * 2.7 - 0.28, t * 2.7 + 0.28, B + 4.5, B + 4.95, -3.15, 3.15, gold)
          // pendants under the beams
          for (let i = -4; i <= 4; i++) {
            g.limb([[i * 0.52, B + 4.5, t * 2.72, 0.14], [i * 0.52, B + 4.2 + 0.03 * i * i * 0.3, t * 2.72, 0.02]], bright, 4, 0.5)
            g.limb([[t * 2.72, B + 4.5, i * 0.52, 0.14], [t * 2.72, B + 4.2 + 0.03 * i * i * 0.3, i * 0.52, 0.02]], bright, 4, 0.5)
          }
        }
        block(hull, -3, 3, B + 4.8, B + 4.95, -3, 3, 0x8c1f1a)
        const K = B + 4.9
        for (const [r0, y0, r1, y1, lift] of [[5.6, 0, 3.7, 1.15, 0.4], [4, 1.35, 2.6, 2.2, 0.3], [2.9, 2.4, 1.7, 3.1, 0.24], [1.9, 3.25, 1, 3.8, 0.18]]) {
          skirt(hull, 4, r0, K + y0, r1, K + y1, { lift, tiles, rim: gold, under: wine, m: 6, thick: 0.14, horns: lift * 1.6 })
          hull.turned([[K + y1 - 0.1, r1 + 0.02], [K + y1 + 0.3, r1 + 0.02]], bright, 4)
        }
        hull.turned([[3.9, 0.95], [4.2, 0.8], [4.5, 0.85], [4.7, 0.45], [5, 0.5], [5.2, 0.28], [6, 0.17], [7.4, 0.02]].map(([y, k]) => [K + y, k]), bright, 10)
        // a gable on each side: blue glass in a golden frame
        for (let q = 0; q < 4; q++) {
          hull.at(0, 0, 0, 1, (q * PI) / 2)
          hull.skin([3.1, 4.05].map((z) => [[1.5, K + 0.1, z], [0, K + 2.1, z], [-1.5, K + 0.1, z]]), teal)
          for (const t of [-1, 1]) {
            hull.quad(...[[t * 1.75, K, 4.15], [0, K + 2.35, 4.15], [0, K + 2.35, 2.2], [t * 1.75, K, 2.9]][t > 0 ? 'slice' : 'reverse'](), tiles[0])
            hull.limb([[t * 1.8, K - 0.02, 4.15, 0.15], [t * 0.95, K + 1, 4.18, 0.14], [0, K + 2.4, 4.15, 0.14]], gold, 5)
            hull.limb([[t * 1.75, K, 4.15, 0.13], [t * 2.05, K + 0.2, 4.2, 0.1], [t * 2.05, K + 0.62, 4.2, 0.02]], gold, 5)
          }
          hull.limb([[0, K + 2.35, 4.15, 0.13], [0, K + 2.8, 4.3, 0.09], [0, K + 3.35, 4.2, 0.02]], gold, 5)
          hull.plate(0, K + 0.75, 4.05, 0.42, 0.06, bright, 10)
        }
        hull.at()
        // his seat, and he: four faces, eight arms, gold all over
        for (const [k, y0, y1, c] of [[1.55, 0, 0.3, white], [1.4, 0.3, 0.45, gold], [1.25, 0.45, 1.05, wine], [1.42, 1.05, 1.2, gold], [1.3, 1.2, 1.35, bright]]) block(hull, -k, k, B + y0, B + y1, -k, k, c)
        hull.at(0, B + 1.35, 0, 0.92)
        {
          const q = hull
          q.turned([[0, 1.05], [0.16, 1.15], [0.3, 1.02]], bright, 20, (t) => 1 + 0.05 * Math.abs(sin(t * 6)))
          for (const t of [-1, 1]) q.limb([[t * 0.25, 0.52, 0, 0.3], [t * 0.86, 0.5, 0.32, 0.25], [t * 0.3, 0.42, 0.66, 0.17]], shade, 8)
          q.turned([[0.3, 0.52, 0.44], [0.62, 0.42, 0.34], [1, 0.35, 0.28], [1.32, 0.46, 0.32], [1.55, 0.44, 0.29], [1.66, 0.17, 0.17], [1.76, 0.15, 0.15]], gold, 14)
          q.turned([[1.5, 0.47, 0.34], [1.6, 0.36, 0.27]], bright, 14)
          q.turned([[1.72, 0.16], [1.82, 0.27], [2, 0.31], [2.16, 0.29]], gold, 14)
          q.turned([[2.14, 0.34], [2.22, 0.33], [2.36, 0.24], [2.4, 0.27], [2.55, 0.17], [2.6, 0.19], [2.8, 0.09], [3.15, 0.01]], bright, 12)
          for (let i = 0; i < 4; i++) {
            const c = cos((i * PI) / 2),
              e = sin((i * PI) / 2),
              at = (u, v, w, k) => [c * u + e * w, v, c * w - e * u, k]
            q.limb([at(0, 2.06, 0.3, 0.03), at(0, 1.96, 0.36, 0.05)], bright, 5)
            for (const t of [-1, 1]) {
              q.limb([at(t * 0.06, 2.06, 0.3, 0.012), at(t * 0.17, 2.05, 0.25, 0.012)], 0x4a2f0e, 4)
              q.limb([at(t * 0.07, 1.88, 0.27, 0.012), at(0, 1.86, 0.3, 0.02)], 0x8a4a1e, 4)
            }
          }
          for (const t of [-1, 1])
            for (let i = 0; i < 4; i++) {
              const hand = [t * (0.62 + 0.14 * i), 0.82 + 0.5 * i, 0.5 - 0.13 * i]
              q.limb([[t * 0.42, 1.5, 0, 0.13], [t * (0.78 + 0.06 * i), 0.98 + 0.3 * i, 0.06 - 0.05 * i, 0.1], [...hand, 0.065]], gold, 6)
              // what he holds: a book, beads, a shell, a bowl, a disc …
              if (i % 2) q.plate(hand[0], hand[1] + 0.16, hand[2] - 0.02, 0.13, 0.05, bright, 9)
              else q.box(hand[0], hand[1] + 0.12, hand[2], 0.12, 0.2, 0.08, bright)
            }
        }
        hull.at()
        // flowers: garlands of marigolds on his seat, and in vases
        for (let q = 0; q < 4; q++) {
          g.at(0, 0, 0, 1, (q * PI) / 2)
          for (const u of [-0.8, 0, 0.8]) g.limb([[u - 0.34, B + 1.02, 1.48, 0.07], [u - 0.2, B + 0.72, 1.5, 0.08], [u, B + 0.6, 1.5, 0.09], [u + 0.2, B + 0.72, 1.5, 0.08], [u + 0.34, B + 1.02, 1.48, 0.07]], u ? 0xf0a51e : 0xf5c832, 6)
          for (const t of [-1, 1]) {
            g.turned([[0, 0.14], [0.3, 0.2], [0.5, 0.1]].map(([y, k]) => [B + y, k, k, t * 2, 2.1]), 0x2f5f9a, 8)
            ball(g, t * 2, B + 0.72, 2.1, 0.24, t > 0 ? 0xf0a51e : 0xd94b6a, 7)
          }
        }
        g.at()
        // the altar before him, and the urn
        block(g, -1.5, 1.5, F, F + 1, 5, 5.8, wine)
        block(g, -1.6, 1.6, F + 1, F + 1.1, 4.9, 5.9, gold)
        for (const t of [-1, 1]) {
          for (const u of [0.35, 0.75, 1.15]) {
            g.limb([[t * u, F + 1.1, 5.4, 0.035], [t * u, F + 1.5, 5.4, 0.03]], 0xf4e3a0, 5)
            g.limb([[t * u, F + 1.5, 5.4, 0.03], [t * u, F + 1.62, 5.4, 0.005]], 0xffb04a, 4)
          }
        }
        censer(g, 0, F, 7.6, 1)
        joss(place, 0, F + 1.5, 7.6)
        // ---- elephants ----
        function elephant(q, x, y, z, k, turn, { heads = 1, skin, cloth, n = 8 }) {
          const at = nest(q, x, y, z, k, turn)
          at()
          q.limb([[0, 1.9, -1.75, 0.55], [0, 1.95, -1.35, 0.98], [0, 2.02, -0.5, 1.12], [0, 2.02, 0.5, 1.1], [0, 2.15, 1.15, 0.85], [0, 2.3, 1.5, 0.5]], skin, n + 2)
          for (const u of [-1, 1]) for (const w of [-1.15, 0.85]) q.limb([[u * 0.55, 1.7, w, 0.45], [u * 0.6, 0.9, w + 0.02, 0.34], [u * 0.6, 0, w, 0.38]], skin, n)
          q.limb([[0, 2.2, -2, 0.08], [0, 1.5, -2.3, 0.06], [0, 0.95, -2.2, 0.09]], skin, 4)
          // the cloth on his back
          q.limb([[0, 2.1, -0.85, 1.1], [0, 2.12, -0.8, 1.14], [0, 2.12, 0.6, 1.14], [0, 2.1, 0.65, 1.1]].map(([u, v, w, r]) => [u, v, w, r * 1.02]), cloth, n + 2)
          for (const w of [-0.86, 0.62]) q.limb([[0, 2.11, w, 1.19], [0, 2.11, w + 0.08, 1.19]], bright, n + 2)
          for (let h = 0; h < heads; h++) {
            const t = (h - (heads - 1) / 2) * 0.82
            at(0, 2.55, 1.05, 1, t)
            q.limb([[0, -0.1, 0.1, 0.5], [0, 0.1, 0.5, 0.72], [0, 0.1, 0.95, 0.66], [0, -0.15, 1.3, 0.42]], skin, n)
            for (const u of [-1, 1]) {
              ball(q, u * 0.27, 0.52, 0.75, 0.36, skin, n)
              q.limb([[u * 0.55, 0.35, 0.5, 0.1], [u * 1, 0.25, 0.3, 0.5], [u * 1.12, -0.25, 0.25, 0.42], [u * 0.95, -0.7, 0.3, 0.06]], skin, n, 0.16)
              q.limb([[u * 0.3, -0.25, 1.2, 0.11], [u * 0.36, -0.5, 1.6, 0.09], [u * 0.34, -0.4, 2, 0.02]], 0xf7f3e4, 6)
              q.limb([[u * 0.5, 0.12, 1.12, 0.05], [u * 0.46, 0.1, 1.2, 0.03]], 0x1f1c1a, 5)
            }
            q.limb([[0, -0.05, 1.3, 0.36], [0, -0.6, 1.62, 0.28], [0, -1.25, 1.66, 0.21], [0, -1.75, 1.5, 0.16], [0, -1.9, 1.2, 0.12], [0, -1.72, 1.02, 0.08]], skin, n)
            // the golden plate on the forehead, and a small crown
            q.limb([[0, 0.62, 1.1, 0.05], [0, 0.3, 1.5, 0.2], [0, 0, 1.64, 0.04]], bright, 6, 0.5)
            q.turned([[0.78, 0.3], [0.95, 0.32], [1.15, 0.16], [1.5, 0.02]].map(([v, r]) => [v, r, r, 0, 0.72]), bright, 8)
          }
          q.at()
        }
        block(hull, -9.6, -5.4, F, F + 0.9, 0.2, 6.6, white)
        block(hull, -9.8, -5.2, F + 0.9, F + 1.05, 0, 6.8, gold)
        elephant(hull, -7.5, F + 1.05, 3.1, 1, 0, { heads: 3, skin: 0xd9d9d6, cloth: 0xa8281f })
        // the small ones, carved of wood, that people bring him
        for (const [u, w, k, c, t] of [[6.2, 5.6, 0.34, 0x8a5a34, -0.3], [7.5, 5.1, 0.34, 0x9a6a3e, -0.3], [8.7, 4.3, 0.34, 0x8a5a34, -0.4], [6.6, 3.7, 0.26, 0xe8e6e0, -0.2], [7.8, 3.2, 0.26, 0x6f452a, -0.3], [8.8, 2.4, 0.26, 0xe2b244, -0.4], [7.1, 2.2, 0.2, 0x8a5a34, -0.2], [8.1, 1.5, 0.2, 0x9a6a3e, -0.3]])
          elephant(g, u, F + 0.05, w, k, t, { skin: c, cloth: 0xa8281f, n: 5 })
        // ---- the hall one comes in by: two closed wings, a way between them, a long roof ----
        const z0 = 25,
          z1 = 31
        for (const u of [-10.6, -7.2, -3.6, 3.6, 7, 9.8]) for (const w of [z0, z1]) block(hull, u - 0.2, u + 0.2, F, F + 4, w - 0.2, w + 0.2, white)
        for (const [p, q] of [[-10.5, -3.7], [3.7, 9.7]]) {
          block(hull, p, q, F, F + 4, z0 + 0.4, z1 - 0.4, 0xefe8d8)
          block(hull, p - 0.05, q + 0.05, F, F + 0.7, z0 + 0.3, z1 - 0.3, 0x8d7a68)
          for (const [w, t] of [[z0 + 0.4, -1], [z1 - 0.4, 1]])
            for (let i = 0; i < 2; i++) {
              const u = p + ((i + 0.5) * (q - p)) / 2
              block(g, u - 1, u + 1, F + 1.1, F + 3, w - 0.06, w + 0.06, 0x6b3a22)
              b(u, F + 2.05, w + t * 0.05, 1.7, 1.6, 0.06, 'glass')
            }
        }
        block(hull, -10.8, 10, F + 3.9, F + 4.3, z0 - 0.3, z1 + 0.3, white)
        longRoof(hull, -11.4, 10.6, F + 3.95, F + 7, 4.6, tiles, gold, { z: (z0 + z1) / 2, n: 10, horns: 0.9 })
        for (const t of [-1, 1]) sheetAcross2(hull, t > 0 ? 10 : -10.8, F + 4.2, F + 6.6, (z0 + z1) / 2, 3.4, wine)
        // the name over the way in, to both sides
        for (const turn of [0, PI]) {
          const m = turn ? -(z0 - 0.3) : z1 + 0.3,
            mid = turn ? 0 : 0
          hull.at(0, 0, 0, 1, turn)
          block(hull, mid - 3.5, mid + 3.5, F + 2.62, F + 3.92, m + 0.5, m + 0.64, gold)
          block(hull, mid - 3.36, mid + 3.36, F + 2.74, F + 3.8, m + 0.6, m + 0.68, wine)
          for (const t of [-1, 1]) block(hull, mid + t * 3.2 - 0.06, mid + t * 3.2 + 0.06, F + 3.85, F + 4.3, m + 0.5, m + 0.62, gold)
          ink.at(0, 0, 0, 1, turn)
          title(ink, 'book', s.text, mid, F + 2.77, F + 3.77, m + 0.69, 6.2, 0xf6dd86, { most: 0.62 })
        }
        hull.at()
        ink.at()
        shut(disc.map(([u, , w]) => [u, w]), F)
        hold(-5, 5, 10, 20, F)
        hold(-11.4, 10.3, 18, a[0], F)
      },

      // ---- the observatory on the way up: a round house of two floors with a dome that opens to the sky ----
      observatory(g, ink, b, s, { hull, level, shut }) {
        const white = 0xf2f2ee,
          grey = 0xb9bcb8,
          blue = 0x2b5f9a,
          dark = 0x31383d,
          N = 20,
          F = 0.45,
          R = 10.9,
          at = (i, r) => [r * sin((i / N) * 2 * PI), r * cos((i / N) * 2 * PI), (i / N) * 2 * PI],
          low = min(...Array.from({ length: N }, (_, i) => level(...at(i, 12.6))), 0) - 1,
          tube = (q, list, color) => q.turned(list, color, N)
        tube(hull, [[low, 12.5], [F, 12.5]], grey)
        for (const [y0, y1, r, c] of [[F, F + 6.6, R - 0.35, white], [F, F + 0.5, R, 0x8d9296], [F + 3.05, F + 3.6, R + 0.25, white], [F + 6.3, F + 7.1, R + 0.25, white], [F + 3.2, F + 3.45, R + 0.3, blue]]) tube(hull, [[y0, r], [y1, r]], c)
        tube(hull, [[F + 6.9, R - 0.2], [F + 7.12, R - 0.2]], 0xa9aca8)
        for (let i = 0; i < N; i++) {
          // a pier between two panes, on both floors; the way in is at the front
          const [u, w, t] = at(i + 0.5, R - 0.12)
          g.at(u, 0, w, 1, t)
          g.box(0, F + 3.4, 0, 0.42, 6.3, 0.5, white)
          g.at()
          const [x, z, turn] = at(i, (R - 0.3) * cos(PI / N))
          if (i) b(x, F + 1.8, z, 2.7, 2.5, 0.08, 'glass', undefined, 0, turn)
          b(x, F + 5, z, 2.7, 2.3, 0.08, 'glass', undefined, 0, turn)
        }
        // the dome: ribs, and the slit it looks through
        const D = F + 7.1,
          r = 4.35
        hull.turned([[D, r + 0.3], [D + 0.55, r + 0.3], [D + 0.62, r + 0.1]], 0xd4d8d9, 28)
        hull.turned(Array.from({ length: 9 }, (_, i) => [D + 0.6 + r * 0.94 * sin((i / 8) * (PI / 2)), max(0.05, r * cos((i / 8) * (PI / 2)))]), 0xf4f6f6, 28)
        const arc = (x, lift, color, k) => {
          const path = Array.from({ length: 9 }, (_, i) => {
            const f = 0.12 + (i / 8) * 1.62,
              q = Math.sqrt(max(0, 1 - (x / r) ** 2)) * r + lift
            return [x, D + 0.6 + q * 0.94 * sin(f), q * cos(f), k]
          })
          g.limb(path, color, 5)
        }
        for (const x of [-0.42, -0.14, 0.14, 0.42]) arc(x, -0.02, dark, 0.16)
        for (const x of [-0.72, 0.72]) arc(x, 0.05, 0xcfd4d6, 0.12)
        g.limb([[0, D + 1.6, r - 1.2, 0.3], [0, D + 2.7, r + 0.15, 0.3]], 0x2b3034, 9)
        // the porch with the name
        const z = R - 0.3
        for (const u of [-2.9, 2.9]) hull.turned([[low, 0.24], [F + 3.2, 0.24]].map(([y, k]) => [y, k, k, u, z + 3]), white, 10)
        block(hull, -3.5, 3.5, F + 3.1, F + 3.45, z - 0.6, z + 3.5, white)
        block(hull, -3.55, 3.55, F + 3.2, F + 3.35, z + 3.5, z + 3.56, blue)
        block(hull, -3.4, 3.4, low, F, z - 1, z + 3.4, grey)
        for (const u of [-0.95, 0.95]) b(u, F + 1.3, z - 0.02, 1.8, 2.5, 0.06, 'glass')
        block(g, -2.05, 2.05, F + 2.55, F + 2.75, z - 0.1, z + 0.06, dark)
        const e = down(g, -3.2, 3.2, z + 3.4, F, level, [0xcfcabd, 0xc4bfb2])
        block(hull, -4.6, 4.6, F + 5.9, F + 7.5, R + 0.16, R + 0.36, blue)
        title(ink, 'heavy', s.text, 0, F + 5.98, F + 7.42, R + 0.37, 8.7, 0xffffff, { most: 0.6, sizes: [1, 0.8] })
        shut(Array.from({ length: N }, (_, i) => at(i, 12.5).slice(0, 2)), F)
        shut([[-3.4, z], [3.4, z], [3.4, e[0]], [-3.4, e[0]]], F)
      },

      // ---- พระมหาธาตุเจดีย์ไตรภพ ไตรมงคล on the top of the hill, 32 m: a round golden house with sixteen round windows, one
      // round stair on each side of it, a terrace with small chedis on its roof, and on that the great cone, ring upon ring,
      // all of polished stainless steel. Before it the long court: bells in frames and flags on the left, a hall on the right ----
      steelchedi(g, ink, b, s, { place, hull, steel, lit, level, shut, hold, spot }) {
        s.painted = true
        const F = s.up, // the floor of the court
          R = 10.2, // the round house
          P = 13.6, // what it stands on
          U = F + 4.3, // the terrace on it
          gold = 0xcda527,
          ochre = 0x9c7716,
          bright = 0xe6eaed,
          mid = 0xaab2b9,
          dark = 0x3a4147,
          stone = 0xa7a49b,
          joint = 0x75726b,
          white = 0xe9e9e4,
          at = (t, r, y) => [r * sin(t), y, r * cos(t)],
          deg = PI / 180,
          // (the far end of the court rises a little, to the road)
          floor = (w) => F + clamp((w - 56) / 18, 0, 1) * 0.5,
          foot = (...list) => min(...list.map(([u, w]) => level(u, w))) - 0.8,
          // rings one above the other, without lids
          hoop = (q, list, color, n) =>
            q.skin(
              list.map(([y, r]) => around(r, y, n)),
              color,
              false,
            )
        // ---- the ground it was given ----
        hull.turned([[foot(...around(P, 0, 12).map(([u, , w]) => [u, w])), P], [F, P]], stone, 32)
        hull.turned([[F - 0.35, P + 0.14], [F, P + 0.14]], 0xc9c6bb, 32)
        for (const [z0, z1] of [[10, 24], [24, 40], [40, 56], [56, 75]]) {
          const low = foot([-7.6, z0], [-7.6, z1], [7.6, z0], [7.6, z1])
          hull.skin([z0, z1].map((z) => [[-7.7, low, z], [7.7, low, z], [7.7, floor(z) - 0.03, z], [-7.7, floor(z) - 0.03, z]]), stone)
        }
        // the way from the road to it
        g.quad([7.6, floor(61), 61], [7.6, floor(74.5), 74.5], [14.6, level(14.6, 74.5) + 0.03, 74.5], [14.6, level(14.6, 61) + 0.03, 61], stone)
        for (const [w0, w1] of [[61, 61.3], [74.2, 74.5]]) g.quad([7.6, floor(w0) + 0.01, w0], [7.6, floor(w1) + 0.01, w1], [14.6, level(14.6, w1) + 0.04, w1], [14.6, level(14.6, w0) + 0.04, w0], 0xc9c6bb)
        paving(hull, -7.7, 7.7, 24, 56, 3, 6, F, stone, joint)
        paving(hull, -7.7, 7.7, 56.06, 74, 3, 3, floor, stone, joint)
        paving(g, -6.3, 6.3, 12.4, 23.97, 13, 12, F + 0.012, 0xd3d6d4, 0xa9adab, 0.02)
        const rail = (q, p, e, o) => q.railing(p, e, bright, { h: 1.05, post: 1.9, bars: 0.34, thick: 0.08, ...o })
        // (round the edge of the ground, but for where the court comes in)
        for (let i = 0; i < 28; i++) {
          const [t0, t1] = [i, i + 1].map((k) => (36 + k * (288 / 28)) * deg)
          rail(steel, at(t0, P - 0.2, F), at(t1, P - 0.2, F), { post: 3, bars: 0.62 })
        }
        // ---- the round house ----
        hoop(hull, [[F, R], [U - 0.3, R]], gold, 48)
        hoop(hull, [[F, R + 0.1], [F + 0.34, R + 0.1], [F + 0.38, R]], ochre, 48)
        hoop(hull, [[U - 0.34, R], [U - 0.26, R + 0.34], [U - 0.05, R + 0.42], [U, R + 0.3], [U, 0.01]], 0xc8a842, 48)
        // (a row of golden petals along its edge)
        for (let i = 0; i < 112; i++) {
          const [p, q, e] = [[i, U - 0.06], [i + 1, U - 0.06], [i + 0.5, U + 0.17]].map(([k, y]) => at((k * 360 * deg) / 112, R + 0.43, y))
          g.tri(p, q, e, 0xe0b93c)
          g.tri(q, p, e, 0xb58d22)
        }
        for (let i = 0; i < 16; i++) {
          const t = i * 22.5 * deg
          steel.at(0, 0, 0, 1, t + 11.25 * deg)
          for (const u of [-0.13, 0.13]) steel.limb([[u, F + 0.1, R + 0.05, 0.1], [u, U - 0.3, R + 0.05, 0.1]], i % 2 ? bright : mid, 6)
          // a round window, one of his images in it, and over it a small crown of steel
          g.at(0, 0, 0, 1, t)
          g.plate(0, F + 1.5, R - 0.08, 0.98, 0.07, 0x20160f, 24)
          g.turned([[0.76, 0.4, 0.2], [0.92, 0.4, 0.2], [0.98, 0.25, 0.14], [1.46, 0.19, 0.12], [1.62, 0.07, 0.06], [1.68, 0.11, 0.09], [1.84, 0.1, 0.08], [2.02, 0.01, 0.01]].map(([y, p, q]) => [F + y, p, q, 0, R + 0.03]), 0xe7b93c, 10)
          g.limb(Array.from({ length: 25 }, (_, k) => [1.02 * sin(k * 15 * deg), F + 1.5 + 1.02 * cos(k * 15 * deg), R + 0.03, 0.06]), 0xe3bb45, 4)
          g.at()
          steel.at(0, 0, 0, 1, t)
          steel.turned(Array.from({ length: 6 }, (_, k) => [[F + 2.66 + k * 0.17, 0.34 - k * 0.055], [F + 2.76 + k * 0.17, 0.3 - k * 0.055]]).flat().concat([[F + 3.86, 0.01]]).map(([y, r]) => [y, r, r * 0.5, 0, R + 0.1]), bright, 8)
          steel.at()
        }
        // ---- the two stairs up its sides, a golden naga down each of them ----
        const n = 25,
          turn = 42.6 * deg,
          t0 = 54 * deg,
          land = 7 * deg,
          H = U - F
        for (const d of [-1, 1]) {
          const step = (a, e, y, c) => {
            const q = [at(a, R + 0.05, 0), at(a, R + 1.5, 0), at(e, R + 1.5, 0), at(e, R + 0.05, 0)].map(([x, , z]) => [d * x, z])
            if (d < 0) q.reverse()
            hull.skin([F, y].map((h) => q.map(([x, z]) => [x, h, z])), c)
          }
          for (let i = 0; i < n; i++) step(t0 + (turn * i) / n, t0 + (turn * (i + 1)) / n, F + ((i + 1) * H) / (n + 1), i % 2 ? 0xd5d2c8 : 0xc6c3b8)
          step(t0 + turn, t0 + turn + land, U, 0xd5d2c8)
          const along = (f, up = 0.15) => {
            const [x, , z] = at(t0 + turn * f, R + 1.42, 0)
            return [d * x, F + up + H * f * 0.96, z]
          }
          for (let i = 0; i < 5; i++) rail(steel, along(i / 5), along((i + 1) / 5), { bars: 0.5, post: 1.8 })
          const [p, e, q] = [at(t0 + turn, R + 1.42, U), at(t0 + turn + land, R + 1.42, U), at(t0 + turn + land, R + 0.1, U)].map(([x, y, z]) => [d * x, y, z])
          rail(steel, p, e)
          rail(steel, e, q)
          rail(steel, at(d * (t0 + turn + land), R + 0.02, U), at(d * 108 * deg, R + 0.02, U))
          const body = Array.from({ length: 13 }, (_, i) => [...along(1 - i / 12, 1.42), 0.13 + i * 0.008]),
            [hx, hy, hz] = along(0, 0),
            fx = d * -0.35
          steel.limb([...body, [hx, hy + 1.05, hz + 0.45, 0.24], [hx, hy + 1.1, hz + 0.95, 0.26], [hx, hy + 1.6, hz + 1.2, 0.25], [hx + fx * 0.3, hy + 2.05, hz + 1.3, 0.26], [hx + fx, hy + 2.12, hz + 1.75, 0.19], [hx + fx * 1.4, hy + 2.06, hz + 2.05, 0.08]], 0xdcae30, 9)
          steel.limb([[hx, hy + 2.25, hz + 1.2, 0.16], [hx, hy + 2.75, hz + 0.95, 0.12], [hx, hy + 3.15, hz + 0.6, 0.02]], 0xe9c253, 6, 0.4)
          for (const k of [-1, 1]) ball(g, hx + fx * 0.75 + k * 0.17, hy + 2.24, hz + 1.55 - (k * fx) / 3, 0.06, 0x1a130c, 6)
          g.limb([[hx + fx * 1.2, hy + 1.98, hz + 1.9, 0.04], [hx + fx * 1.6, hy + 1.8, hz + 2.25, 0.015]], 0xb8281d, 4)
        }
        // ---- the terrace: a railing with hoops and balls, flags, small chedis, and bowls for the years and the months ----
        const way = (v) => Math.abs((v <= 180 ? v : 360 - v) - (54 + 42.6 + 3.5)) < 6
        for (let i = 0; i < 40; i++) {
          const [a, e] = [i * 9, (i + 1) * 9]
          if (way((a + e) / 2)) continue
          rail(steel, at(a * deg, R + 0.02, U), at(e * deg, R + 0.02, U), { h: 1.25, post: 1.6, bars: 0.32 })
          ball(steel, ...at(a * deg, R + 0.02, U + 1.5), 0.16, bright, 8)
          if (i % 2) {
            steel.at(0, 0, 0, 1, (a + 4.5) * deg)
            steel.limb(Array.from({ length: 17 }, (_, k) => [0.5 * sin(k * 22.5 * deg), U + 0.68 + 0.5 * cos(k * 22.5 * deg), R + 0.12, 0.045]), bright, 4)
            steel.at()
          }
          if (i % 3 === 0) {
            const [x, y, z] = at((a + 0.8) * deg, R - 0.16, U)
            flag(g, ['thai', 'king', 'saffron'][(i / 3) % 3], x, y, z, 2.7, 0.85, i % 2 ? 1 : -1)
          }
        }
        const small = (q, x, y, z, k, n = 10) =>
          [[[[0, 0.5], [0.22, 0.5], [0.24, 0.36]], mid], [[[0.24, 0.24], [0.42, 0.44], [0.8, 0.52], [1.15, 0.36], [1.22, 0.24]], bright], ...Array.from({ length: 5 }, (_, i) => [[[1.2 + i * 0.17, 0.3 - i * 0.045], [1.24 + i * 0.17, 0.42 - i * 0.06], [1.34 + i * 0.17, 0.42 - i * 0.06], [1.38 + i * 0.17, 0.26 - i * 0.045]], i % 2 ? mid : bright]), [[[2.02, 0.1], [2.2, 0.08], [2.24, 0.17], [2.36, 0.05], [2.9, 0.01]], bright]].forEach(([list, c]) => q.turned(list.map(([h, r]) => [y + h * k, r * k, r * k, x, z]), c, n))
        for (let i = 0; i < 16; i++) {
          const t = (i + 0.5) * 22.5
          if (Math.abs((t <= 180 ? t : 360 - t) - 101) < 9) continue
          const [x, y, z] = at(t * deg, R - 0.9, U)
          if (i % 2) small(steel, x, y, z, 1.05)
          else {
            // (or a dome of steel on a foot)
            steel.turned([[0, 0.34], [0.1, 0.34], [0.14, 0.09], [0.62, 0.07], [0.7, 0.3], [0.78, 0.62], [0.95, 0.66], [1.2, 0.52], [1.4, 0.24], [1.46, 0.08], [1.75, 0.02]].map(([h, r]) => [y + h, r, r, x, z]), bright, 12)
          }
        }
        // the open round under the cone: columns, a wheel with twelve bowls
        const C = U + 2.5
        for (let i = 0; i < 16; i++) steel.limb([[...at((i + 0.5) * 22.5 * deg, 5.45, U), 0.11], [...at((i + 0.5) * 22.5 * deg, 5.45, C + 0.1), 0.11]], i % 2 ? bright : mid, 6)
        for (let i = 0; i < 24; i++) hull.tri([0, C, 0], at((i + 1) * 15 * deg, 5.6, C), at(i * 15 * deg, 5.6, C), i % 2 ? 0xb98d26 : 0xa77e20)
        steel.turned([[U, 0.5], [U + 0.25, 0.5], [U + 0.3, 0.16], [C, 0.16]], bright, 12)
        steel.limb(Array.from({ length: 25 }, (_, k) => [1.9 * sin(k * 15 * deg), U + 0.72, 1.9 * cos(k * 15 * deg), 0.05]), mid, 5)
        for (let i = 0; i < 12; i++) {
          const [x, , z] = at(i * 30 * deg, 1.9, 0)
          steel.limb([[0, U + 1.5, 0, 0.04], [x * 0.55, U + 1.3, z * 0.55, 0.04], [x, U + 0.76, z, 0.04]], bright, 4)
          steel.turned([[0.78, 0.1], [0.84, 0.24], [1, 0.3], [1.1, 0.25]].map(([y, r]) => [U + y, r, r, x, z]), mid, 9)
        }
        // ---- the cone: bright rods round it, one above the other, and between them one looks into its dark inside ----
        const shape = [[6.75, 5.75], [8, 5.45], [12, 4.55], [16.7, 2.95], [19.5, 1.95], [22.4, 1.02]],
          wide = (y) => {
            const i = max(1, shape.findIndex(([h]) => h >= y)),
              [p, q] = [shape[i - 1], shape[i]]
            return mix(p[1], q[1], clamp((y - p[0]) / (q[0] - p[0]), 0, 1))
          },
          rings = 37,
          h = (22.4 - 6.75) / rings
        hoop(steel, [[C - 0.1, 5.3], [C - 0.06, 5.72], [C + 0.14, 5.72], [C + 0.2, 5.5]], bright, 40)
        for (let i = 0; i < rings; i++) {
          const y = F + 6.75 + i * h,
            r = wide(6.75 + (i + 0.5) * h),
            sides = r > 2.6 ? 40 : 26,
            deep = min(0.2, r * 0.16)
          hoop(steel, [[y, r - deep], [y + h * 0.34, r - deep]], dark, sides)
          hoop(steel, [[y + h * 0.3, r - deep], [y + h * 0.38, r - 0.02], [y + h * 0.56, r], [y + h * 0.7, r - 0.05], [y + h * 0.74, r - deep]], i % 3 ? bright : mid, sides)
          hoop(steel, [[y + h * 0.72, r - deep], [y + h, r - deep]], i % 2 ? mid : 0x868e95, sides)
        }
        // its neck, the bowl, the umbrella, and the long point of small discs
        for (let i = 0; i < 8; i++) hoop(steel, [[22.4, 0.86], [22.5, 0.98], [22.62, 0.98], [22.72, 0.84], [22.78, 0.84]].map(([y, r]) => [F + y + i * 0.38, r - i * 0.028]), i % 2 ? mid : bright, 14)
        hoop(steel, [[25.4, 0.66], [25.6, 0.84], [25.9, 0.86], [26.1, 0.66], [26.2, 0.5], [26.4, 0.62], [26.7, 0.6], [26.9, 0.36], [27.3, 0.34]].map(([y, r]) => [F + y, r]), bright, 14)
        steel.turned([[27.3, 0.4], [27.36, 0.92], [27.58, 0.96], [27.66, 0.5], [27.95, 0.34]].map(([y, r]) => [F + y, r]), mid, 18)
        for (let i = 0; i < 9; i++) hoop(steel, [[27.95, 0.2], [28, 0.42], [28.1, 0.42], [28.3, 0.16], [28.36, 0.16]].map(([y, r]) => [F + y + i * 0.4, r * (1 - i * 0.085)]), i % 2 ? mid : bright, 10)
        steel.turned([[31.5, 0.05], [31.8, 0.09], [31.9, 0.03], [32.6, 0.01]].map(([y, r]) => [F + y, r]), bright, 6)
        // (the cloths wound round it, hanging in folds)
        const cloth = (y, tall, c, c2) => {
          hull.turned([[F + y, wide(y) + 0.1], [F + y + tall * 0.5, wide(y + tall * 0.5) + 0.17], [F + y + tall, wide(y + tall) + 0.08]], c, 48, (t) => 1 + 0.01 * sin(t * 24))
          for (let i = 0; i < 16; i++) g.limb([0, 0.25, 0.5, 0.75, 1].map((k) => [...at((i + k) * 22.5 * deg, wide(y) + 0.15, F + y + 0.08 - 1.5 * k * (1 - k)), 0.05 + 0.3 * k * (1 - k)]), c2, 5)
        }
        cloth(10.75, 0.72, 0xe0aa1e, 0xc9920f)
        cloth(7.05, 0.66, 0xe2902a, 0xd17a14)
        // ---- before the house: the altar with its yellow cloth, three flags, white urns, the bowl for the joss sticks ----
        block(g, -2.1, 2.1, F + 0.02, F + 0.3, R + 1.1, R + 2.8, 0xd5a92a)
        block(g, -1.7, 1.7, F + 0.3, F + 0.95, R + 1.5, R + 2.4, 0xefe9d6)
        block(g, -1.8, 1.8, F + 0.95, F + 1.03, R + 1.4, R + 2.5, 0xd5a92a)
        ;['thai', 'saffron', 'king'].forEach((kind, i) => flag(g, kind, i * 0.9 - 0.9, F + 0.3, R + 1.3, 3.6, 1))
        for (const u of [-1.3, -0.65, 0, 0.65, 1.3]) {
          g.turned([[1.03, 0.14], [1.12, 0.09], [1.3, 0.18], [1.36, 0.15]].map(([y, r]) => [F + y, r, r, u, R + 2]), 0xe7b93c, 8)
          ball(g, u, F + 1.46, R + 2, 0.16, [0xf0c93a, 0xf3efe2, 0xd5523c, 0xf3efe2, 0xf0c93a][Math.round(u / 0.65 + 2)], 6)
        }
        for (const u of [-3.1, 3.1]) g.turned([[0, 0.28], [0.16, 0.28], [0.3, 0.16], [0.7, 0.34], [1, 0.36], [1.3, 0.16], [1.45, 0.07], [1.75, 0.01]].map(([y, r]) => [F + y, r, r, u, R + 1.9]), 0xf1f0ea, 10)
        censer(g, 0, F, R + 5.2, 1.15)
        joss(place, 0, F + 1.75, R + 5.2)
        for (const t of [-1, 1]) {
          small(steel, t * 11, F + 0.9, 13.8, 1.9, 16)
          hull.turned([[foot([t * 11, 13.8]), 1.7], [F + 0.55, 1.7], [F + 0.9, 1.3]].map(([y, r]) => [y, r, r, t * 11, 13.8]), gold, 16)
        }
        // (no shoes beyond here)
        for (const u of [-5.2, -2.6, 2.6, 5.2]) {
          g.turned([[0, 0.2], [0.05, 0.2], [0.1, 0.1], [0.34, 0.07]].map(([y, r]) => [F + y, r, r, u, 24.2]), 0xb3261c, 8)
          g.limb([[u, F + 0.3, 24.2, 0.02], [u, F + 1.15, 24.2, 0.02]], 0xd9dcde, 4)
          g.plate(u, F + 1.32, 24.18, 0.21, 0.02, 0xb3261c, 14)
          g.plate(u, F + 1.32, 24.2, 0.175, 0.02, 0xf4f4f0, 14)
        }
        // ---- on the left: the low golden wall, the bells in their frames, flags ----
        {
          const [w0, w1] = [26.6, 71.4],
            top = (w) => floor(w) + 0.5,
            PICTURES = [0xa8402c, 0xd9c48a, 0x3d6a94, 0xc98a2c, 0x5d7f49]
          hull.skin([w0, 56, w1].map((w) => [[-7.85, floor(w) - 0.6, w], [-6.2, floor(w) - 0.6, w], [-6.2, top(w), w], [-7.85, top(w), w]]), gold)
          hull.skin([w0, 56, w1].map((w) => [[-7.9, top(w), w], [-6.15, top(w), w], [-6.15, top(w) + 0.06, w], [-7.9, top(w) + 0.06, w]]), 0xcfd1cf)
          // whose bell it is stands on a white plate on a small golden desk before it
          const desk = (w, y) => {
            g.skin([w - 0.23, w + 0.23].map((v) => [[-7, y, v], [-6.34, y, v], [-6.34, y + 0.1, v], [-6.74, y + 0.36, v], [-7, y + 0.36, v]]), gold)
            g.quad([-6.35, y + 0.112, w + 0.19], [-6.35, y + 0.112, w - 0.19], [-6.73, y + 0.362, w - 0.19], [-6.73, y + 0.362, w + 0.19], white)
            g.skin([w - 0.14, w + 0.14].map((v) => [[-6.99, y + 0.36, v], [-6.82, y + 0.36, v], [-6.82, y + 0.58, v], [-6.9, y + 0.7, v], [-6.99, y + 0.58, v]]), 0xd9b136)
          }
          for (let k = 0; k < 5; k++) {
            const a = 30.2 + k * 8.75,
              y = top(a + 2.6) + 0.06
            for (const w of [a, a + 2.7, a + 5.4]) steel.limb([[-7.35, y - 0.05, w, 0.1], [-7.35, y + 2.28, w, 0.1]], bright, 7)
            steel.limb([[-7.35, y + 2.3, a - 0.34, 0.13], [-7.35, y + 2.3, a + 5.74, 0.13]], bright, 8)
            for (const w of [a - 0.36, a + 5.76]) ball(steel, -7.35, y + 2.3, w, 0.18, mid, 8)
            for (const i of [0, 1, 2]) steel.box(-7.35, y + 2.52 + i * 0.16, a + 2.7, 0.26 - i * 0.04, 0.1, 0.8 - i * 0.2, i % 2 ? mid : bright)
            for (let i = 0; i < 8; i++) {
              const w = a + 0.42 + i * 0.6 + (i > 3 ? 0.36 : 0)
              steel.limb([[-7.35, y + 2.2, w, 0.022], [-7.35, y + 1.9, w, 0.022]], mid, 4)
              g.turned([[1.2, 0.225], [1.25, 0.215], [1.34, 0.19]].map(([v, r]) => [y + v, r, r, -7.35, w]), 0xd2a230, 9)
              g.turned([[1.34, 0.18], [1.5, 0.165]].map(([v, r]) => [y + v, r, r, -7.35, w]), 0x6f6233, 9)
              g.turned([[1.5, 0.175], [1.58, 0.165], [1.68, 0.12], [1.72, 0.05], [1.8, 0.085], [1.9, 0.07], [1.96, 0.02]].map(([v, r]) => [y + v, r, r, -7.35, w]), 0xd2a230, 9)
              // (and a round picture in a frame of steel over it)
              steel.limb([[-7.42, y + 2.63, w, 0.185], [-7.34, y + 2.63, w, 0.185]], bright, 10)
              g.limb([[-7.35, y + 2.63, w, 0.14], [-7.33, y + 2.63, w, 0.14]], PICTURES[(i * 3 + k) % 5], 8)
              desk(w, y)
            }
            ;['thai', 'saffron', 'king'].forEach((kind, i) => flag(g, kind, -6.95 - i * 0.12, y, a - 1.1 - i * 0.42, 2.9 + (i % 2) * 0.3, 1.05))
            for (const w of [a - 0.75, a - 2.6]) desk(w, top(w) + 0.06)
          }
          ink.at(-6.19, 0, 63.5, 1, PI / 2)
          ink.words('book', s.text[4], 0, floor(63.5) + 0.12, 0, 0.27, 0x6b2414, { deep: 0.02 })
          ink.at(-6.19, 0, 49.5, 1, PI / 2)
          ink.words('book', s.text[5], 0, floor(49.5) + 0.13, 0, 0.21, 0x6b2414, { deep: 0.02 })
          ink.at()
        }
        // ---- on the right: the red kerb, the steps with the good wishes, the hall under a green roof ----
        {
          const [w0, w1] = [26, 53],
            Y = F + 1.4,
            low = foot([9.6, w0], [17, w0], [9.6, w1], [17, w1]),
            wish = (text, w, y, tall, color, u) => {
              ink.at(u - 0.01, 0, w, 1, -PI / 2)
              ink.words('book', text, 0, y, 0, tall, color, { deep: 0.02 })
              ink.at()
            }
          block(hull, 9.6, 17.1, low, Y, w0, w1, stone)
          block(g, 6.9, 7.12, F, F + 0.27, 23.4, 58, 0xa51f2b)
          block(g, 7.12, 8.7, F, F + 0.25, 23.4, 58, 0xc9a25a)
          block(hull, 8.7, 9.62, F, F + 0.94, w0, 56, 0x24372f)
          block(g, 8.66, 8.7, F + 0.36, F + 0.44, w0, 56, 0xd9a032)
          block(g, 8.66, 9.62, F + 0.94, F + 1, w0, 56, 0xdf9c26)
          block(hull, 9.56, 9.62, F + 1, Y + 0.02, w0, w1, 0xdf9422)
          block(hull, 9.62, 17.05, Y, Y + 0.03, w0 + 0.1, w1 - 0.1, 0x8d99a3)
          for (let i = 0; i < 7; i++) block(g, 7.3 + i * 0.33, 9.62, F, F + 0.2 * (i + 1), 37.2, 40.4, i % 2 ? 0xc9c5b8 : 0xbab6a9)
          wish(s.text[2], 31.6, F + 1.08, 0.25, 0xa3201a, 9.56)
          wish(s.text[1], 46.6, F + 1.08, 0.25, 0xa3201a, 9.56)
          wish(s.text[3], 45.8, F + 0.52, 0.3, 0xe3c04a, 8.7)
          for (let w = w0 + 0.9; w <= w1; w += 4.22) for (const u of [10.1, 16.6]) {
            g.turned([[0, 0.24], [0.3, 0.24], [0.36, 0.13], [3.3, 0.11], [3.5, 0.2]].map(([v, r]) => [Y + v, r, r, u, w]), 0xd1a02e, 8)
            if (u < 11) g.limb([[u, Y + 2.5, w, 0.05], [u - 1, Y + 2.98, w, 0.05]], 0xd1a02e, 4)
          }
          const E = Y + 2.95,
            T_ = Y + 5.4
          for (const [u0, u1, k] of [[8.7, 13.4, 1], [18, 13.4, -1]]) {
            const q = [[u0, E, w1 + 0.9], [u0, E, w0 - 0.9], [u1, T_, w0 - 0.9], [u1, T_, w1 + 0.9]]
            hull.quad(...(k > 0 ? [...q].reverse() : q), 0x3c7f5e)
            hull.quad(...(k > 0 ? q : [...q].reverse()).map(([u, y, w]) => [u, y - 0.09, w]), 0xb9c1bd)
            // (corrugated sheet)
            for (let w = w0 - 0.7; w < w1 + 0.9; w += 0.55) g.limb([[u0, E + 0.015, w, 0.045], [u1, T_ + 0.015, w, 0.045]], 0x347353, 3)
          }
          for (const w of [w0 + 0.1, w1 - 0.1]) hull.skin([w - 0.05, w + 0.05].map((z) => [[10.1, E + 0.6, z], [16.6, E + 0.6, z], [13.4, T_ - 0.15, z]]), 0xd9d6c9)
          g.limb([[13.4, T_ + 0.06, w0 - 0.95, 0.13], [13.4, T_ + 0.06, w1 + 0.95, 0.13]], 0x2c6549, 6)
          block(g, 8.68, 8.74, E - 0.24, E, w0 - 0.9, w1 + 0.9, 0xdca83a)
          // the images on their steps, and the great ball of steel
          block(g, 15, 16.4, Y, Y + 0.6, w0 + 2, w1 - 2, 0x8f2a20)
          block(g, 15.7, 16.4, Y + 0.6, Y + 1.1, w0 + 2, w1 - 2, 0xc99a2a)
          for (let i = 0; i < 7; i++) seated(g, 16.05, Y + 1.1, w0 + 4 + i * 3.1, i === 3 ? 1.25 : 0.95, -PI / 2, i % 3 === 1 ? 0xe9ebe6 : 0xe7b432)
          for (let i = 0; i < 9; i++) g.turned([[0.6, 0.14], [0.68, 0.08], [0.86, 0.17], [0.9, 0.14]].map(([v, r]) => [Y + v, r, r, 15.3, w0 + 4 + i * 2.3]), i % 2 ? 0xe7b93c : 0xdfe4e7, 8)
          ball(steel, 11.4, Y + 1.15, w0 + 2.6, 0.66, bright, 18)
          for (const [u, w] of [[0.45, 0.45], [-0.45, 0.45], [0.45, -0.45], [-0.45, -0.45]]) steel.limb([[11.4 + u, Y, w0 + 2.6 + w, 0.04], [11.4 + u * 0.9, Y + 0.72, w0 + 2.6 + w * 0.9, 0.04]], mid, 5)
          for (let i = 0; i < 6; i++) flag(g, ['king', 'saffron', 'thai'][i % 3], 9.3, F + 1, w0 + 1.4 + i * 4.9, 2.9, 0.8, -1)
        }
        // ---- lamps with round glasses ----
        for (const [u, w] of [[-5.9, 25.4], [-5.9, 45.6], [-5.9, 63.2], [7.9, 31], [7.9, 44], [7.9, 57]]) {
          const y = floor(w) + (u > 0 ? 0.25 : 0)
          g.turned([[0, 0.16], [0.3, 0.14], [0.34, 0.06], [3.4, 0.05]].map(([v, r]) => [y + v, r, r, u, w]), 0x2c3236, 8)
          g.limb([[u - 0.42, y + 3.3, w, 0.035], [u + 0.42, y + 3.3, w, 0.035]], 0x2c3236, 4)
          for (const d of [-0.42, 0.42]) ball(lit, u + d, y + 3.52, w, 0.21, 0xfbf7ea, 10)
        }
        // ---- the twelve animals of the years ----
        YEARS.forEach((beast, i) => {
          const w = 12.9 + i * 1.08
          block(g, -7.45, -6.25, F, F + 0.5, w - 0.5, w + 0.5, i % 2 ? gold : 0xa52c20)
          g.at(-6.9, F + 0.5, w, 0.86, PI / 2)
          beast(g)
          g.at()
        })
        // ---- the name, where one turns off the road ----
        {
          const [u, w] = [9.4, 79.4],
            y = level(u, w)
          hull.at(u, y, w, 1, PI / 2 - 0.1)
          block(hull, -3.9, 3.9, -0.8, 0.35, -0.4, 0.4, 0xb9b5a8)
          block(hull, -3.6, 3.6, 0.35, 1.85, -0.22, 0.22, 0x1e4a38)
          block(hull, -3.75, 3.75, 1.85, 1.98, -0.3, 0.3, gold)
          hull.at()
          ink.at(u, y, w, 1, PI / 2 - 0.1)
          title(ink, 'book', [s.text[0]], 0, 0.5, 1.7, 0.235, 6.9, 0xf0c64a, { most: 0.62 })
          ink.at()
        }
        // ---- the wood it stands in ----
        for (const [u, w, r] of [[-12, 23, 5.6], [-14.5, 30, 6.6], [-12.2, 37.4, 5.2], [-15, 43.6, 7], [-12, 50, 5.4], [-14.8, 56.6, 6.8], [-12.2, 63.6, 5.4], [-14.6, 70.4, 6.4], [-12, 78, 5], [-18, 15, 6.2], [-17.6, 4, 5.6], [-16.6, -7, 5.4], [-7, -18, 5.8], [4, -18.4, 5.2], [18.4, -6, 4.6], [18.6, 7.4, 5], [18.5, 18, 4.6]]) tree(spot, u, w, r)
        // what stops wheels: the house and its ground, the walls, the hall (on to the court one can drive)
        shut(Array.from({ length: 24 }, (_, i) => at(i * 15 * deg, P, 0)).map(([u, , w]) => [u, w]), F)
        hold(-7.9, -6.1, 12, 72, F + 1)
        hold(6.9, 17.1, 23.4, 58, F + 1)
      },

      // ---- the copy of the Shwedagon that the Burmese of the town built beside วัดคลองแห: 20 m wide, 17 m high, all golden ----
      goldchedi(g, ink, b, s, { place, hull, steel, level, shut, hold }) {
        const gold = 0xe3a82a,
          light = 0xf0c04a,
          deep = 0xb97f17,
          white = 0xf1eee4,
          F = 0.95,
          W = 16,
          turned = (list, color, n, o) => steel.turned(list.map(([y, r]) => [y, r]), color, n, o)
        // the terrace
        block(hull, -W, W, -0.8, F - 0.12, -W, W, 0xcdc7b7)
        block(hull, -W - 0.2, W + 0.2, F - 0.12, F, -W - 0.2, W + 0.2, white)
        paving(g, 0.8 - W, W - 0.8, 0.8 - W, W - 0.8, 10, 10, F + 0.012, 0xc4b89f, 0xa3937a, 0.04)
        const rail = (p, q) => g.railing(p, q, white, { h: 1, post: 2.6, bars: 0.55, thick: 0.17 }),
          e = W - 0.25
        rail([-e, F, -e], [e, F, -e])
        for (const t of [-1, 1]) {
          rail([t * e, F, -e], [t * e, F, e])
          rail([t * e, F, e], [t * 2.7, F, e])
        }
        const foot = down(g, -2.5, 2.5, W + 0.2, F, level, [0xdcd6c6, 0xcfc8b6])
        cheeks(g, -2.5, 2.5, W + 0.2, F, foot, white, 0.7)
        // (and the way to it from the street)
        block(hull, -2.65, 2.65, -0.5, 0.04, foot[0] - 0.1, 29.6, 0x9c978b)
        paving(g, -2.6, 2.6, foot[0] - 0.05, 29.55, 2, 5, 0.05, 0xb3aea2, 0x85817a)
        for (const t of [-1, 1]) lion(g, t * 3.95, 0.05, W + 1.9, 1.6, 0xefe7d0, 0xcf9724)
        // the square plinth with its corners cut in steps, white below and golden above
        for (const [y0, y1, a, c] of [[F, F + 0.9, 10, white], [F + 0.9, F + 1.05, 10.15, gold], [F + 1.05, F + 1.75, 9.3, light], [F + 1.75, F + 1.88, 9.45, deep]])
          for (const [p, q] of [[a, a - 2.2], [a - 1.1, a - 1.1], [a - 2.2, a]]) block(c === white ? hull : steel, -p, p, y0, y1 + (p < a ? 0.004 : 0), -q, q, c)
        // eight-sided steps
        for (const [y0, y1, r] of [[2.8, 3.5, 8.3], [3.5, 4.15, 7.4], [4.15, 4.75, 6.6]]) {
          turned([[y0, r], [y1 - 0.14, r - 0.12]], gold, 8)
          turned([[y1 - 0.14, r + 0.06], [y1, r + 0.06]], light, 8)
        }
        // rings, the bell, rings, the lotus, the bud of the banana, the umbrella
        turned([[4.75, 5.85], [5.05, 5.85], [5.1, 5.5], [5.35, 5.5], [5.4, 5.2]], light, 40)
        turned([[5.4, 5.1], [5.7, 4.85], [6.2, 4.2], [6.9, 3.55], [7.5, 3.15]], gold, 40)
        turned([[7.5, 3.24], [7.75, 3.12]], light, 40)
        turned([[7.75, 3.02], [8.5, 2.55], [9.1, 2.05], [9.45, 1.75]], gold, 40)
        for (let i = 0; i < 7; i++) turned([[9.45 + i * 0.28, 1.5 - i * 0.12], [9.52 + i * 0.28, 1.78 - i * 0.125], [9.65 + i * 0.28, 1.78 - i * 0.125], [9.73 + i * 0.28, 1.46 - i * 0.12]], i % 2 ? light : gold, 24)
        turned([[11.4, 0.85], [11.6, 1.22], [11.75, 1.16], [11.85, 0.8]], light, 24, (t) => 1 + 0.07 * Math.abs(sin(t * 6)))
        turned([[11.85, 0.78], [12.05, 1.06], [12.2, 1], [12.3, 0.66]], gold, 24, (t) => 1 + 0.07 * Math.abs(cos(t * 6)))
        turned([[12.3, 0.62], [12.75, 0.78], [13.3, 0.7], [14, 0.42], [14.6, 0.24]], light, 18)
        for (let i = 0; i < 5; i++) turned([[14.6 + i * 0.3, 0.2], [14.62 + i * 0.3, 0.66 - i * 0.11], [14.74 + i * 0.3, 0.6 - i * 0.11], [14.9 + i * 0.3, 0.14]], i % 2 ? gold : light, 12)
        turned([[16.1, 0.07], [16.5, 0.05]], deep, 6)
        ball(steel, 0, 16.75, 0, 0.2, light, 8)
        g.skin([-0.02, 0.02].map((z) => [[0, 16.28, z], [0.55, 16.34, z], [0.42, 16.44, z], [0.55, 16.56, z], [0, 16.48, z]]), light)
        // the small ones round it
        const small = (x, y, z, k) => {
          const set = (list, c, n = 10) => steel.turned(list.map(([h, r]) => [y + h * k, r * k, r * k, x, z]), c, n)
          block(g, x - 0.8 * k, x + 0.8 * k, y, y + 0.35 * k, z - 0.8 * k, z + 0.8 * k, white)
          set([[0.35, 0.78], [0.5, 0.78], [0.52, 0.62], [0.68, 0.62]], light, 8)
          set([[0.68, 0.56], [0.95, 0.42], [1.3, 0.3], [1.5, 0.2]], gold)
          set([[1.5, 0.24], [1.6, 0.24], [1.62, 0.16], [1.78, 0.18], [2.2, 0.06]], light)
          set([[2.2, 0.15], [2.3, 0.11], [2.75, 0.01]], gold, 7)
        }
        for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) small(x * 8.05, F + 1.88, z * 8.05, 1.5)
        for (let q = 0; q < 4; q++)
          for (const u of [-5.2, -2.9, 2.9, 5.2]) {
            const [x, z] = [[u, 8.75], [8.75, -u], [-u, -8.75], [-8.75, u]][q]
            small(x, F + 1.88, z, 0.72)
          }
        // a shrine with a white image in it in the middle of each side
        for (let q = 0; q < 4; q++) {
          const t = (q * PI) / 2,
            z = 10.35
          g.at(0, 0, 0, 1, t)
          steel.at(0, 0, 0, 1, t)
          block(g, -1.5, 1.5, F, F + 0.5, z - 0.5, z + 1, white)
          for (const u of [-1.2, 1.2]) for (const w of [z - 0.2, z + 0.75]) steel.turned([[F + 0.5, 0.13], [F + 2.5, 0.11]].map(([y, r]) => [y, r, r, u, w]), gold, 7)
          block(steel, -1.45, 1.45, F + 2.5, F + 2.68, z - 0.5, z + 1, light)
          for (let i = 0; i < 4; i++) block(steel, -1.35 + i * 0.3, 1.35 - i * 0.3, F + 2.68 + i * 0.32, F + 3 + i * 0.32, z - 0.4 + i * 0.12, z + 0.9 - i * 0.12, i % 2 ? light : gold)
          steel.turned([[F + 3.9, 0.2], [F + 4.3, 0.1], [F + 4.9, 0.01]].map(([y, r]) => [y, r, r, 0, z + 0.25]), light, 7)
          g.at()
          steel.at()
          const [x, w] = [z * sin(t), z * cos(t)]
          seated(g, x + 0.1 * sin(t), F + 0.5, w + 0.1 * cos(t), 1.05, t, 0xf4f5f0)
        }
        // before it: an urn, flags, and the name beside the stairs
        censer(g, 0, F, 13.3, 1)
        joss(place, 0, F + 1.5, 13.3)
        for (const t of [-1, 1]) flag(g, 'faith', t * 15.4, F, 15.4, 5, 1.5, t)
        block(g, -12.4, -6, 0, 0.3, W + 1, W + 1.6, 0xb9b3a4)
        block(g, -12.2, -6.2, 0.3, 1.9, W + 1.15, W + 1.45, 0x7b1f18)
        block(g, -12.35, -6.05, 1.9, 2.02, W + 1.1, W + 1.5, gold)
        title(ink, 'book', s.text, -9.2, 0.42, 1.82, W + 1.47, 5.5, 0xf5d774, { most: 0.56 })
        shut([[-W, -W], [W, -W], [W, W], [-W, W]], F)
        hold(-3, 3, W, foot[0], F)
        hold(-12.4, -6, W + 1, W + 1.6, 2)
      },

      // ---- พระปรางค์สามยอด of วัดโคกสมานคุณ: a long golden hall on a white platform, a gabled porch and a dark spire at each of
      // its three crossings, a tall prang behind it; before it the court with its small golden houses, lamps and fence, and at
      // its west end the red-faced ท้าวเวสสุวรรณ. You can go up the stairs and right through it ----
      samprang(g, ink, b, s, { place, hull, lit, level, shut, hold, park, spot }) {
        s.painted = true
        // (cars of visitors in the forecourt, old trees beside the gate and at the east end)
        for (let i = 0; i < 11; i++) if (dice(i, 71, 5) < 0.6) park(-13.5 + i * 3, 34.2, dice(i, 71, 6) < 0.6 ? 1 : -1)
        for (const [u, w, r] of [[-20.4, 41, 5], [-20.2, 47.5, 4.4], [21.8, 2, 4.2], [22, -6.5, 3.6], [-30.5, -3, 3.6]]) tree(spot, u, w, r)
        const F = 2.3, // the floor
          P = 11.5, // from one crossing to the next
          X = 19, // half the platform
          Z = 7.2,
          E = P + 4.1, // the walls: half the length of the hall, half its width, the porches' half width and how far they reach out
          W = 2.3,
          A = 1.75,
          O = 3.9,
          H = F + 4.05, // where the walls end
          T = 0.3, // how thick they are
          white = 0xf0efe9,
          shade = 0xdcdbd4,
          gold = 0xc99b3f,
          light = 0xe3bf62,
          deep = 0x97692a,
          wall_ = 0xc9a165,
          blue = 0x3a68b4,
          pale = 0x86a7d6,
          red = 0x8e2022,
          wood = 0x6f5138,
          tiles = [0x6d3225, 0x7a3b2c, 0x652d20, 0x733829],
          roof = { tiles, edge: 0x8b5a3c, under: 0x7e1f22, horn_: 0xa98a5c, eaves: 0xbfa193 },
          all = [g, hull],
          put = (x = 0, y = 0, z = 0, t = 0) => all.forEach((q) => q.at(x, y, z, 1, t))

        
        // ---- the platform: white mouldings, a floor of polished slabs with a dark band, balusters round it ----
        block(hull, -X - 0.3, X + 0.3, -1.2, 0.34, -Z - 0.3, Z + 0.3, shade)
        block(hull, -X - 0.12, X + 0.12, 0.34, 0.62, -Z - 0.12, Z + 0.12, white)
        block(hull, -X + 0.14, X - 0.14, 0.6, F - 0.5, -Z + 0.14, Z - 0.14, white)
        block(hull, -X, X, F - 0.52, F - 0.3, -Z, Z, white)
        block(hull, -X - 0.2, X + 0.2, F - 0.3, F, -Z - 0.2, Z + 0.2, white)
        for (const y of [0.98, 1.32]) block(g, -X + 0.06, X - 0.06, y, y + 0.1, -Z + 0.06, Z - 0.06, shade)
        paving(g, 0.5 - X, X - 0.5, 0.5 - Z, Z - 0.5, 27, 10, F + 0.012, 0xa9a093, 0x8c8376, 0.03)
        const e = X - 0.05,
          f = Z - 0.05,
          half = 1.75,
          feet = [-P, 0, P].map((c) => down(hull, c - half, c + half, Z + 0.2, F, level, [0x8d8b84, 0x98968f], 0.31, 0.165))
        for (const t of [-1, 1]) {
          balusters(g, [t * e, F, -f], [t * e, F, f], white)
          balusters(g, [t * (P + half + 0.25), F, f], [t * e, F, f], white, { last: false })
          balusters(g, [t * (half + 0.25), F, f], [t * (P - half - 0.25), F, f], white)
        }
        balusters(g, [-e, F, -f], [e, F, -f], white, { first: false, last: false })
        ;[-P, 0, P].forEach((c, i) => {
          const [end, low] = feet[i]
          for (const t of [-1, 1]) {
            const x = c + t * (half + 0.25)
            // the wall below the sloping balusters
            hull.skin([x - 0.2, x + 0.2].map((u) => [[Z + 0.15, F + 0.02], [end + 0.1, low + 0.02], [end + 0.1, low - 1.2], [Z + 0.15, -1.2]].map(([w, y]) => [u, y, w])), white)
            balusters(g, [x, F, f], [x, low, end + 0.1], white, { gap: 0.4, post: 9, first: false })
          }
          hold(c - half - 0.5, c + half + 0.5, Z, end + 0.3, F)
          // (slabs of dark stone beside the steps)
          for (const t of [-1, 1]) hull.skin([c + t * (half - 0.14), c + t * half].sort((p, q) => p - q).map((u) => [[Z + 0.18, F + 0.01], [end + 0.05, low + 0.14], [end + 0.05, low - 0.6], [Z + 0.18, F - 0.8]].map(([w, y]) => [u, y + 0.03, w])), 0x23252a)
        })
        shut([[-X - 0.3, -Z - 0.3], [X + 0.3, -Z - 0.3], [X + 0.3, Z + 0.3], [-X - 0.3, Z + 0.3]], F)

        
        // ---- the walls. A stretch runs from p to q, left to right as one sees it from outside; holes: [what, where its middle
        // is]; rear: nothing but the wall can be seen of it ----
        const KIND = { door: [1.25, 0, 2.75], window: [0.95, 0.6, 2.4], slim: [0.74, 0.6, 2.4], niche: [1.1, 0.75, 2.5] },
          faces = (q, x0, x1, y0, y1, holes, z, color, dir = 1) => {
            // a plane with holes in it
            const put4 = (a, c, y, v) => a < c - 0.001 && y < v - 0.001 && (dir > 0 ? q.quad([a, y, z], [c, y, z], [c, v, z], [a, v, z], color) : q.quad([c, y, z], [a, y, z], [a, v, z], [c, v, z], color))
            let x = x0
            for (const [c, w, lo, hi] of holes) {
              put4(x, c - w / 2, y0, y1)
              put4(c - w / 2, c + w / 2, y0, max(y0, lo))
              put4(c - w / 2, c + w / 2, min(y1, hi), y1)
              x = c + w / 2
            }
            put4(x, x1, y0, y1)
          },
          stretch = ([x0, z0], [x1, z1], list = [], { rear = false } = {}) => {
            const L = hypot(x1 - x0, z1 - z0),
              t = atan2(-(z1 - z0), x1 - x0),
              holes = list.map(([what, c = 0]) => [c, KIND[what][0], F + KIND[what][1], F + KIND[what][2], what]),
              open = holes.filter((h) => h[4] !== 'niche' && !(rear && h[4] === 'door'))
            put((x0 + x1) / 2, 0, (z0 + z1) / 2, t)
            // the wall itself: outside, inside, and the sides of its openings
            const top = H + 1.25
            faces(hull, -L / 2, L / 2, F, top, open, 0, wall_)
            faces(g, -L / 2, L / 2, F, top, open, -T, 0xdad6c8, -1)
            for (const [c, w, lo, hi] of open) {
              const [a, d] = [c - w / 2, c + w / 2]
              hull.quad([a, lo, -T], [a, lo, 0], [a, hi, 0], [a, hi, -T], blue)
              hull.quad([d, lo, 0], [d, lo, -T], [d, hi, -T], [d, hi, 0], blue)
              hull.quad([a, hi, 0], [d, hi, 0], [d, hi, -T], [a, hi, -T], blue)
              if (lo > F) hull.quad([a, lo, -T], [d, lo, -T], [d, lo, 0], [a, lo, 0], 0xb9b2a4)
            }
            // mouldings at its foot and its head
            const gaps = holes.filter((h) => h[2] === F)
            for (const [y0, y1, d, c] of [[F, F + 0.16, 0.2, deep], [F + 0.16, F + 0.3, 0.15, 0x3f6b58], [F + 0.3, F + 0.42, 0.11, gold], [F + 0.42, F + 0.5, 0.07, red]]) {
              let x = -L / 2
              for (const h of [...gaps, [L / 2 + 0.3, 0.6]]) {
                const r = h[0] - h[1] / 2 - 0.3
                if (r > x + 0.02) block(g, x, min(r, L / 2), y0, y1, 0, d, c)
                x = h[0] + h[1] / 2 + 0.3
              }
            }
            for (const [y0, y1, d, c] of [[H - 0.5, H - 0.36, 0.06, gold], [H - 0.36, H - 0.24, 0.04, red], [H - 0.24, H - 0.1, 0.09, light], [H - 0.1, H + 0.06, 0.17, gold]]) block(g, -L / 2, L / 2, y0, y1, 0, d, c)
            // lozenges all over it, in each a small coloured one
            const frames = holes.map(([c, w, lo, hi]) => [c, w / 2 + 0.34, lo - 0.2, hi + 0.3])
            const k = rear ? 1.9 : 1 // (behind, where hardly anybody looks, they are large)
            for (let j = 0, y = F + 0.74; y < H - 0.62; j++, y += 0.27 * k)
              for (let i = 0, n = Math.round((L - 0.2) / (0.41 * k)); i < n + (j % 2); i++) {
                const x = (i - (n - 1 + (j % 2)) / 2) * ((L - 0.2) / n)
                if (Math.abs(x) > L / 2 - 0.05 || frames.some(([c, w, lo, hi]) => (Math.abs(x - c) < w && y > lo && y < hi) || (y >= hi && Math.abs(x - c) < w * (1 - (y - hi) / 1.25)))) continue
                const mark = (r, q, z, c) => g.quad([x - r, y, z], [x, y - q, z], [x + r, y, z], [x, y + q, z], c)
                mark(0.182 * k, 0.235 * k, 0.012, (i + j) % 2 ? 0xe2c07a : 0xdab468)
                if (!rear) mark(0.07, 0.1, 0.02, [red, 0x3f6f5e, 0xf0dca0][(i + (j >> 1)) % 3])
              }
            // the frames: golden columns, a pointed gable over them; shutters or door leaves that stand open inwards
            for (const [c, w, lo, hi, what] of holes) {
              const a = w / 2,
                foot = what === 'door' ? F : lo - 0.16,
                tall = what === 'door' ? 1.35 : 1.15
              for (const q of [-1, 1]) {
                const x = c + q * (a + 0.16)
                block(g, x - 0.1, x + 0.1, foot, hi, 0, 0.13, gold)
                block(g, x - 0.15, x + 0.15, foot, foot + 0.34, 0, 0.24, deep)
                block(g, x - 0.13, x + 0.13, foot + 0.34, foot + 0.46, 0, 0.2, light)
                block(g, x - 0.14, x + 0.14, hi - 0.24, hi, 0, 0.19, light)
                g.box(c + q * (a + 0.028), (lo + hi) / 2, 0.03, 0.056, hi - lo, 0.05, pale)
                if (what === 'niche' || (rear && what === 'door')) continue
                const m = what === 'door' ? 0.62 : 0.44
                g.box(c + q * (a + 0.02), (lo + hi) / 2, -T - m / 2, 0.05, hi - lo - 0.04, m, red)
                const leaf_ = [[-T - 0.06, lo + 0.1], [-T - m + 0.06, lo + 0.1], [-T - m + 0.06, hi - 0.14], [-T - 0.06, hi - 0.14]].map(([z, y]) => [c + q * (a - 0.008), y, z])
                g.quad(...(q > 0 ? leaf_.reverse() : leaf_), 0xc79a3a)
              }
              block(g, c - a, c + a, hi, hi + 0.06, 0, 0.05, pale)
              block(g, c - a - 0.34, c + a + 0.34, hi + 0.04, hi + 0.16, 0, 0.2, gold)
              block(g, c - a - 0.3, c + a + 0.3, hi + 0.16, hi + 0.26, 0, 0.16, light)
              if (lo > F) {
                block(g, c - a - 0.36, c + a + 0.36, lo - 0.16, lo - 0.02, 0, 0.26, light)
                block(g, c - a - 0.3, c + a + 0.3, F + 0.5, lo - 0.16, 0, 0.12, gold)
              }
              pediment(g, c, a + 0.3, hi + 0.26, hi + 0.26 + tall, 0.08, 0.06, { field: 0x9a5a2c, edge: light, flame: gold, n: rear ? 3 : 5, teeth: 1, rim: 0.13, size: 0.22, tip: 0.42, bow: 0.3 })
              g.turned([[0, 0.16], [0.1, 0.17], [0.16, 0.07], [0.3, 0.1], [0.36, 0.05], [0.44, 0.055], [0.56, 0.005]].map(([y, r]) => [hi + 0.32 + y, r, r * 0.5, c, 0.13]), light, 6)
              if (what === 'niche') g.quad([c - a, lo, 0.01], [c + a, lo, 0.01], [c + a, hi, 0.01], [c - a, hi, 0.01], 0x7c2321)
              else if (rear && what === 'door') for (const q of [-1, 1]) block(g, c + q * 0.02, c + q * (a - 0.02), lo, hi, 0, 0.03, red), g.box(c + q * a * 0.5, lo + 1.3, 0.035, 0.32, 1.9, 0.01, 0xc79a3a)
            }
            // rows of small images on the inside
            if (!rear || list.length)
              for (let j = 0, y = F + 1; y < F + 3.5; j++, y += 0.56)
                for (let i = 0, n = Math.round((L - 0.5) / 0.52); i < n; i++) {
                  const x = (i - (n - 1) / 2) * ((L - 0.5) / n),
                    z = -T - 0.012
                  if (holes.some(([c, w, lo, hi]) => Math.abs(x - c) < w / 2 + 0.3 && y > lo - 0.2 && y < hi + 0.3)) continue
                  // (small sitting images: the knees, the body, the head)
                  g.tri([x + 0.17, y - 0.19, z], [x - 0.17, y - 0.19, z], [x, y - 0.04, z], 0xb98a35)
                  g.quad([x + 0.07, y - 0.13, z], [x - 0.07, y - 0.13, z], [x - 0.085, y + 0.07, z], [x + 0.085, y + 0.07, z], 0xc79a42)
                  g.quad([x, y + 0.06, z], [x - 0.045, y + 0.12, z], [x, y + 0.22, z], [x + 0.045, y + 0.12, z], 0xb98a35)
                  g.quad([x + 0.22, y - 0.25, z + 0.004], [x - 0.22, y - 0.25, z + 0.004], [x - 0.22, y - 0.21, z + 0.004], [x + 0.22, y - 0.21, z + 0.004], 0xa9b3bd)
                }
          },
          front = [[-E, W], ...[-P, 0, P].flatMap((c) => [[c - A, W], [c - A, O], [c + A, O], [c + A, W]]), [E, W]],
          win = (...c) => c.map((x) => ['window', x]),
          nic = (...c) => c.map((x) => ['niche', x])
        for (let i = 0; i + 1 < front.length; i++) {
          const [p, q] = [front[i], front[i + 1]],
            step = i % 4,
            // the long parts between the porches have four windows, the short ones at the ends one; the sides of a porch one each
            long = q[0] - p[0] > 5,
            list = step === 2 ? [['door']] : step === 0 ? (long ? win(-3, -1, 1, 3) : win(0)) : [['slim']]
          stretch(p, q, list)
          const back = step === 2 ? [['door']] : step === 0 ? (long ? nic(-3, -1, 1, 3) : nic(0)) : []
          stretch([q[0], -q[1]], [p[0], -p[1]], back, { rear: true })
        }
        stretch([E, W], [E, -W], [['door']])
        stretch([-E, -W], [-E, W], [['door']])
        
        // pilasters at all its corners and between the windows: a strip of blue mosaic between golden edges, a lotus on top
        const pilaster = (x, z, t, w = 0.4) => {
          put(x, 0, z, t)
          block(g, -w / 2 - 0.09, w / 2 + 0.09, F, F + 0.4, -0.2, 0.3, deep)
          block(g, -w / 2 - 0.05, w / 2 + 0.05, F + 0.4, F + 0.62, -0.2, 0.25, light)
          block(hull, -w / 2, w / 2, F + 0.3, H - 0.1, -0.2, 0.17, gold)
          for (const q of [-1, 1]) g.quad([q * w * 0.27 - 0.035, F + 0.66, 0.178], [q * w * 0.27 + 0.035, F + 0.66, 0.178], [q * w * 0.27 + 0.035, H - 0.62, 0.178], [q * w * 0.27 - 0.035, H - 0.62, 0.178], light)
          g.quad([-w * 0.27, F + 0.62, 0.174], [w * 0.27, F + 0.62, 0.174], [w * 0.27, H - 0.6, 0.174], [-w * 0.27, H - 0.6, 0.174], blue)
          for (let i = 0; i < 8; i++) {
            const y = F + 0.86 + i * 0.34
            if (y > H - 0.72) break
            g.quad([-0.055, y, 0.181], [0, y - 0.11, 0.181], [0.055, y, 0.181], [0, y + 0.11, 0.181], 0xcfe0ef)
          }
          g.skin([[H - 0.62, 0], [H - 0.5, 0.05], [H - 0.36, 0.02], [H - 0.1, 0.14], [H + 0.02, 0.16]].map(([y, q]) => [[-w / 2 - q, y, 0.17 + q], [w / 2 + q, y, 0.17 + q], [w / 2 + q, y, -0.2], [-w / 2 - q, y, -0.2]]), light)
        }
        for (const [m, t] of [[1, 0], [-1, PI]]) {
          for (const c of [-P, 0, P]) for (const q of [-1, 1]) pilaster(c + q * (A - 0.06), m * (O - 0.04), t), pilaster(c + q * (A + 0.2), m * W, t, 0.3)
          for (const x of [-7.75, -5.75, -3.75, 3.75, 5.75, 7.75]) pilaster(x, m * W, t, 0.3)
          for (const q of [-1, 1]) pilaster(q * (E - 0.16), m * W, t, 0.36)
        }
        for (const q of [-1, 1]) for (const w of [-1, 1]) pilaster(q * E, w * (W - 0.14), (q * PI) / 2, 0.36)
        for (const c of [-P, 0, P]) for (const q of [-1, 1]) for (const w of [-1, 1]) pilaster(c + q * A, w * (O - 0.18), (q * PI) / 2, 0.34)
        put()

        
        // ---- inside: a polished floor with dark bands, a red ceiling with golden stars, beams ----
        const I = F + 0.024,
          C = F + 3.72,
          flat = (q, x0, x1, z0, z1, y, c, dn) => (dn ? q.quad([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], c) : q.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], c)),
          star = (x, z, r, c) => {
            for (const k of [0, PI / 4]) g.quad(...[0, 1, 2, 3].map((i) => [x + r * cos(k - (i * PI) / 2), C - 0.02 - k * 0.004, z - r * sin(k - (i * PI) / 2)]), c)
          }
        flat(g, -E, E, -W, W, I, 0xb4b8b8)
        for (const c of [-P, 0, P]) for (const q of [-1, 1]) flat(g, c - A, c + A, q > 0 ? W : -O, q > 0 ? O : -W, I, 0xa4a9aa)
        for (const q of [-1, 1]) flat(g, 0.4 - E, E - 0.4, q * 1.42 - 0.16, q * 1.42 + 0.16, I + 0.006, 0x22262b)
        for (let i = 0; i < 15; i++) {
          const w = (2 * E) / 15,
            x = -E + (i + 0.5) * w
          flat(hull, x - w / 2, x + w / 2, -W, W, C, 0xa32322, true)
          block(g, x - w / 2 - 0.1, x - w / 2 + 0.1, C - 0.26, C + 0.02, -W + T, W - T, i % 2 ? 0xcaa85a : 0xdfd9c8)
          star(x, 0, 0.28, light)
          for (const [u, v] of [[-0.55, -0.9], [0.55, -0.9], [-0.55, 0.9], [0.55, 0.9], [0, -1.5], [0, 1.5]]) star(x + u, v, 0.14, light)
          for (const q of [-1, 1]) block(g, x - w / 2, x + w / 2, C - 0.12, C, q * (W - T) - 0.05, q * (W - T) + 0.05, gold)
        }
        for (const c of [-P, 0, P])
          for (const q of [-1, 1]) {
            flat(hull, c - A, c + A, q > 0 ? W : -O, q > 0 ? O : -W, C, 0xa32322, true)
            star(c, q * 3.1, 0.24, light)
          }
        
        // in the niches behind the three crossings the golden images, in those of the walls black monks; a house of teak on the right
        const altar = (c, k) => {
          for (const [y0, y1, d, w] of [[0, 0.35, 1.25, 1.35], [0.35, 0.62, 1, 1.15], [0.62, 0.9, 0.75, 0.95]]) block(g, c - w, c + w, F + y0, F + y1, -O + T, -O + T + d, y0 ? 0x5a1b1c : 0x1d1a1b)
          seated(g, c, F + 0.9, -O + 0.95, k, 0, 0xd6a638)
          for (let i = 0; i < 10; i++) {
            const u = c + (i - 4.5) * 0.26,
              y = F + 0.35 + (i % 2) * 0.27
            g.turned([[y, 0.05], [y + 0.16, 0.07], [y + 0.2, 0.03]].map(([a, r]) => [a, r, r, u, -O + 1.42 - (i % 2) * 0.2]), gold, 5)
            ball(g, u, y + 0.3, -O + 1.42 - (i % 2) * 0.2, 0.1, [0xe58fb0, 0xf4f0e8, 0xe9b9cf, 0xf2d04a][i % 4], 5)
          }
        }
        altar(-P, 1.15)
        altar(0, 1.35)
        altar(P, 1.05)
        for (const x of [-8.75, -6.75, -4.75, -2.75, 2.75, 4.75, 6.75, 8.75, 14.1, -14.1]) {
          const z = -W + T
          block(g, x - 0.62, x + 0.62, F, F + 0.62, z, z + 0.62, 0x8a6a3c)
          block(g, x - 0.66, x + 0.66, F + 0.62, F + 0.72, z, z + 0.66, red)
          monk(g, x, F + 0.72, z + 0.34, 0.62, 0, 0x2b2a2c, { n: 8 })
          for (const q of [-1, 1]) block(g, x + q * 0.6 - 0.06, x + q * 0.6 + 0.06, F + 0.72, F + 2.3, z, z + 0.14, gold)
          pediment(g, x, 0.68, F + 2.3, F + 3.1, z + 0.07, 0.06, { field: 0x2c5a86, edge: light, flame: gold, n: 4, teeth: 1, rim: 0.1, size: 0.14, tip: 0.3, bow: 0.3 })
          g.quad([x - 0.54, F + 0.72, z + 0.012], [x + 0.54, F + 0.72, z + 0.012], [x + 0.54, F + 2.3, z + 0.012], [x - 0.54, F + 2.3, z + 0.012], 0x3b6a66)
        }

        
        // ---- the roofs: along the hall between the crossings, and at each crossing in four directions one over the other ----
        const along = (x0, x1, half, eave, ridge) => {
          put((x0 + x1) / 2, 0, 0, PI / 2)
          roofStep(hull, null, (x0 - x1) / 2, (x1 - x0) / 2, half, eave, ridge, { ...roof, open: true })
        }
        for (const q of [-1, 1]) along(q > 0 ? 2.6 : -P + 1.9, q > 0 ? P - 1.9 : -2.6, 4, 6.3, 11.35)
        for (const c of [-P, 0, P]) {
          
          const up = c ? 0 : 0.85
          for (const [t, list] of [
            // to the front and the back: half the width, eaves, ridge, where it ends
            [0, [[3.35, 7.9 + up, 12.9 + up, 3.3], [3.18, 7.1 + up * 0.8, 12 + up, 4.15], [3, 6.3, 11.2 + up * 0.8, 5]]],
            [PI, [[3.35, 7.9 + up, 12.9 + up, 3.3], [3.18, 7.1 + up * 0.8, 12 + up, 4.15], [3, 6.3, 11.2 + up * 0.8, 5]]],
            // and along the hall
            ...[-1, 1].map((q) => [
              (q * PI) / 2,
              !c
                ? [[4, 8.05 + up, 13.35 + up, 2.65], [3.97, 7.2 + up, 12.3 + up, 3.55], [3.94, 6.35 + up, 11.35 + up, 4.4]]
                : q * c > 0
                  ? [[4, 8.05, 13.35, 3.05], [3.97, 7.2, 12.3, 4.25], [3.94, 6.3, 11.35, 5.45]]
                  : [[4, 8.05, 13.35, 2.2], [3.97, 7.2, 12.3, 3.3]],
            ]),
          ]) {
            
            put(c, 0, 0, t)
            let from = 0
            list.forEach(([half, eave, ridge, to], i) => {
              const last = i === list.length - 1,
                porch = t === 0 || t === PI
              roofStep(hull, g, from, to, half, eave, ridge, { ...roof, field: last ? (porch ? 0xb98a2c : 0x8d6a30) : undefined, back: porch ? (last ? 0.76 : 0.3) : 0.6 })
              from = to - 0.75
            })
            
            // under the gable's overhang: ribs, and golden rosettes between them
            if (t === 0) {
              const [half, eave, ridge] = list[list.length - 1],
                m = [half * 0.65, eave + (ridge - eave) * 0.32]
              for (const q of [-1, 1])
                for (let i = 0; i < 6; i++) {
                  const f = (i + 0.15) / 6,
                    [u, v] = [q * m[0] * (1 - f), mix(m[1], ridge, f) - 0.22]
                  g.box(u, v, 4.62, 0.09, 0.09, 0.72, 0x8b2a2a)
                  const e = (i + 0.65) / 6,
                    [x, y] = [q * m[0] * (1 - e), mix(m[1], ridge, e) - 0.17]
                  for (const w of [4.42, 4.78]) g.quad([x, y - 0.02, w + 0.1], [x - 0.07, y - q * 0.1, w], [x, y - 0.02, w - 0.1], [x + 0.07, y + q * 0.1, w], light)
                }
            }
            // the golden gable: a frieze between two mouldings, scrolls, and พระนารายณ์ on his garuda in the middle
            if (t === 0 || t === PI) {
              const z = 4.25,
                y = H + 0.1
              for (const [y0, y1, w, d, k] of [[y, y + 0.2, 2.45, 0.22, light], [y + 0.2, y + 0.82, 2.2, 0.08, deep], [y + 0.82, y + 1.02, 2.1, 0.2, light]]) block(g, -w, w, y0, y1, z - 0.2, z + d, k)
              for (const u of [-1.75, -0.75, 0.75, 1.75]) block(g, u - 0.08, u + 0.08, y + 0.2, y + 0.82, z, z + 0.14, light)
              const leafy = (u, v, r, lean, c) => g.quad([u, v - r, z + 0.05], [u + r * 0.62 + lean * 0.3, v + lean * 0.1, z + 0.09], [u + lean, v + r * 1.15, z + 0.05], [u - r * 0.62 + lean * 0.3, v - lean * 0.1, z + 0.02], c)
              for (const u of [-1.28, -0.4, 0.4, 1.28]) for (const [a, d, r] of [[-0.2, 0, 0.17], [0.2, 0, 0.17], [0, 0.08, 0.2], [0, -0.14, 0.14]]) leafy(u + a, y + 0.5 + d, r, a * 0.8, a ? light : 0xf0d584)
              const top_ = list[list.length - 1][2] - y - 0.5
              for (let j = 0, v = 1.22; v < top_ - 0.3; j++, v += 0.25) {
                const wide = Math.min(1.95, ((top_ - v) / (top_ - 1.4)) * 1.9)
                for (let i = 0, n = Math.round(wide / 0.17); i <= n; i++) {
                  const u = (i - n / 2) * ((wide * 2) / (n + 1))
                  if (Math.abs(u) < 0.3 && v < 2.6) continue
                  leafy(u + (j % 2) * 0.06, y + v, 0.17, u > 0 ? 0.1 : -0.1, [light, gold, 0xf0d584, deep][(i * 3 + j * 5) % 4])
                }
              }
              // (the garuda spreads his wings, the god sits on his shoulders)
              const m = z + 0.3
              g.limb([[0, y + 0.55, m, 0.14], [0, y + 1, m + 0.02, 0.2], [0, y + 1.3, m, 0.12], [0, y + 1.5, m, 0.13], [0, y + 1.66, m, 0.03]], 0xb98140, 7)
              for (const q of [-1, 1]) {
                g.limb([[q * 0.12, y + 1.16, m, 0.09], [q * 0.5, y + 1.05, m, 0.07], [q * 0.62, y + 1.5, m, 0.05]], 0xd3a747, 5)
                g.limb([[q * 0.1, y + 0.6, m, 0.1], [q * 0.34, y + 0.34, m + 0.02, 0.09], [q * 0.28, y + 0.02, m, 0.06]], 0xb98140, 5)
                for (let i = 0; i < 3; i++) g.limb([[q * 0.14, y + 1.0 - i * 0.16, m - 0.08, 0.1], [q * (0.5 - i * 0.05), y + 1.02 - i * 0.2, m - 0.1, 0.12], [q * (0.86 - i * 0.12), y + 0.8 - i * 0.24, m - 0.12, 0.02]], light, 4, 0.5)
              }
              g.turned([[1.6, 0.16], [1.72, 0.18], [1.8, 0.1], [2.02, 0.13], [2.08, 0.06], [2.16, 0.07], [2.44, 0.005]].map(([v, r]) => [y + v, r, r * 0.7, 0, m]), light, 7)
            }
          }
          
          // ---- the crossing: its square neck with golden garudas at the corners, the dark spire ----
          put(c, 0, 0, 0)
          const base = c ? 13.35 : 14.15,
            tip = c ? 22.1 : 24.6
          hull.skin([[10.5, 1.62], [base - 0.55, 1.62], [base - 0.45, 1.95], [base - 0.2, 2.05], [base, 2.02]].map(([y, r]) => [[-r, y, r], [r, y, r], [r, y, -r], [-r, y, -r]]), wood)
          for (const t of [PI / 4, (3 * PI) / 4, (5 * PI) / 4, (7 * PI) / 4]) {
            const at = nest(g, c + 2.5 * sin(t), base - 2.15, 2.5 * cos(t), 1, t)
            at()
            garuda(g, 0xd9ad3c)
          }
          put(c, 0, 0, 0)
          spire(hull, g, 0, base, 0, 2.15, tip - base, 6, wood, 0x94713f, 0x7a5c46)
        }
        put()

        
        // ---- the prang behind: on a stepped foot a tall body with seven rings, and the trident on it ----
        {
          const z = -10.6,
            brick = 0x93603a,
            set = (q, list, c, m) => q.skin(list.map(([y, r]) => notched(r, y, 0, z, m)), c)
          set(hull, [[-0.8, 2.9], [0.5, 2.9], [0.55, 2.7], [1.3, 2.6], [1.35, 2.85], [1.7, 2.85]], white)
          set(hull, [[1.7, 2.4], [2.7, 2.3], [2.75, 2.5], [3.1, 2.5], [3.15, 2.1], [4.2, 2], [4.25, 2.2], [4.6, 2.2], [4.65, 1.8]], gold)
          set(hull, [[4.6, 1.7], [9.2, 1.6], [9.3, 1.9], [9.7, 1.95], [9.8, 1.7]], wall_)
          for (let side = 0; side < 4; side++) {
            put(0, 0, z, (side * PI) / 2)
            pediment(g, 0, 0.95, 7.6, 9.4, 1.72, 0.1, { field: 0x9a5a2c, edge: light, flame: gold, n: 5, teeth: 1, rim: 0.16, size: 0.26, tip: 0.5, bow: 0.3 })
            block(g, -0.62, 0.62, 4.7, 7.6, 1.5, 1.74, 0x5a3424)
            figure(g, 0, 4.9, 1.82, 1.25, light)
            for (const q of [-1, 1]) block(g, q * 0.72 - 0.1, q * 0.72 + 0.1, 4.65, 7.6, 1.5, 1.86, gold)
          }
          put()
          const R = [1.72, 1.7, 1.64, 1.55, 1.43, 1.28, 1.08, 0.8]
          for (let i = 0; i < 7; i++) {
            const y = 9.8 + i * 2.02
            put()
            set(hull, [[y, R[i] * 0.95], [y + 1.5, R[i] * 0.9], [y + 1.58, R[i] * 1.06], [y + 1.86, R[i] * 1.04], [y + 2.04, R[i + 1] * 0.97]], i % 2 ? 0x8a5734 : brick, 0.8)
            for (let side = 0; side < 4; side++) {
              put(0, 0, z, (side * PI) / 2)
              const q = R[i]
              g.quad([-q * 0.4, y + 0.15, q * 0.96], [q * 0.4, y + 0.15, q * 0.96], [q * 0.32, y + 1.2, q * 0.94], [-q * 0.32, y + 1.2, q * 0.94], 0xb98a4a)
              for (const u of [-0.72, -0.3, 0.3, 0.72]) g.tri([(u - 0.13) * q, y + 1.86, q * 1.03], [(u + 0.13) * q, y + 1.86, q * 1.03], [u * q, y + 2.25, q * 1.02], light)
            }
          }
          put()
          hull.turned([[23.9, 0.78], [24.4, 0.66], [24.9, 0.4], [25.15, 0.12]].map(([y, r]) => [y, r, r, 0, z]), 0x7a5138, 12)
          g.limb([[0, 25.1, z, 0.05], [0, 26.9, z, 0.012]], 0xc9a84a, 5)
          for (const [y, r] of [[25.5, 0.34], [25.9, 0.24]]) for (const t of [0, PI / 2]) for (const q of [-1, 1]) g.limb([[0, y, z, 0.03], [q * r * cos(t), y + 0.05, z - q * r * sin(t), 0.028], [q * r * 1.15 * cos(t), y + 0.42, z - q * r * 1.15 * sin(t), 0.008]], 0xc9a84a, 4)
          shut([[-2.9, z - 2.9], [2.9, z - 2.9], [2.9, z + 2.9], [-2.9, z + 2.9]], 9)
        }

        
        // ---- the small golden houses: two with glass round a black monk on the terrace, two open ones in the court ----
        const mondop = (x, y, z, k, glass) => {
          const at = nest(g, x, y, z, k)
          at()
          for (const [y0, y1, r, c] of [[0, 0.2, 0.98, 0x9b9488], [0.2, 0.42, 0.88, deep], [0.42, 0.62, 0.8, gold], [0.62, 0.78, 0.86, light]]) block(g, -r, r, y0, y1, -r, r, c)
          for (const u of [-0.66, 0.66]) for (const w of [-0.66, 0.66]) {
            block(g, u - 0.09, u + 0.09, 0.78, 2.5, w - 0.09, w + 0.09, gold)
            block(g, u - 0.13, u + 0.13, 2.3, 2.5, w - 0.13, w + 0.13, light)
          }
          if (glass) {
            for (const [u, w, a, d] of [[0, 0.64, 1.14, 0.02], [0, -0.64, 1.14, 0.02], [0.64, 0, 0.02, 1.14], [-0.64, 0, 0.02, 1.14]]) b(x + u * k, y + 1.62 * k, z + w * k, a * k, 1.66 * k, d * k, 'glass')
          }
          block(g, -0.86, 0.86, 2.5, 2.68, -0.86, 0.86, light)
          // four gables, three small storeys, a bell, a needle
          for (let i = 0; i < 4; i++) {
            at(0, 0, 0, 1, (i * PI) / 2)
            pediment(g, 0, 0.84, 2.66, 3.85, 0.74, 0.08, { field: deep, edge: light, flame: gold, n: 4, teeth: 1, rim: 0.12, size: 0.2, tip: 0.5, bow: 0.2 })
            g.tri([-0.8, 2.66, 0.7], [0, 3.8, 0], [0, 3.8, 0.7], 0xa0602e)
            g.tri([0.8, 2.66, 0.7], [0, 3.8, 0.7], [0, 3.8, 0], 0xa0602e)
          }
          at()
          spire(g, null, 0, 3.4, 0, 0.6, 3.1, 4, gold, light, light)
          g.at()
        }
        for (const q of [-1, 1]) {
          mondop(q * 5.6, F, 5.2, 0.95, true)
          monk(g, q * 5.6, F + 0.76, 5.2, 0.62, 0, 0x2b2a2c, { n: 9 })
          block(g, q * 5.3 - 1.9, q * 5.3 + 1.9, -0.3, 0.2, 10, 13.8, 0x9b9a94)
          mondop(q * 5.3, 0.2, 11.9, 1, false)
          figure(g, q * 5.3, 0.98, 11.9, 0.86, light)
          hold(q * 5.3 - 1.9, q * 5.3 + 1.9, 10, 13.8, 1)
        }

        
        // ---- the court: six-sided pavers, a strip of orange tiles along the platform ----
        const Y = 0.06,
          G = 22.7,
          side = 0.68
        flat(hull, -25, 16.5, Z + 0.3, G, Y - 0.02, 0x5d4a3a)
        flat(hull, -25, -X - 0.3, -Z - 0.3, Z + 0.3, Y - 0.02, 0x5d4a3a)
        for (let j = 0; ; j++) {
          const w = Z + 1.9 + side * 0.5 + j * side * 0.866
          if (w > G - 0.3) break
          for (let i = 0; ; i++) {
            const u = -24.6 + (i + (j % 2) / 2) * side
            if (u > 16.1) break
            // (in panels: reddish ones between brown ones)
            const c = (Math.floor((u + 30) / 3.3) + Math.floor(w / 3.6)) % 2 ? [0x8c7355, 0x85694c] : [0x7c4a38, 0x744333],
              h = Array.from({ length: 6 }, (_, k) => [u + side * 0.555 * sin((k * PI) / 3), Y, w - side * 0.555 * cos((k * PI) / 3)]).reverse()
            g.quad(h[0], h[1], h[2], h[3], c[(i * 7 + j * 3) % 2])
            g.quad(h[0], h[3], h[4], h[5], c[(i * 7 + j * 3) % 2])
          }
        }
        paving(g, -25, -X - 0.3, -Z - 0.3, Z + 0.3, 6, 16, Y, 0xd08a62, 0xa86a48, 0.03)
        paving(g, -X - 0.3, X + 0.3, Z + 0.3, Z + 1.8, 40, 2, Y, 0xd08a62, 0xa86a48, 0.03)
        
        // silver lamps with four white globes
        for (const [u, w] of [[-13.8, 15], [-9.2, 15], [-2.3, 16.4], [2.3, 16.4], [9.2, 15], [13.8, 15]]) {
          const steel_ = 0xc3c9cd,
            dark = 0x8d9499
          put(u, 0, w, PI / 4)
          for (const [y0, y1, r] of [[0, 0.16, 0.42], [0.16, 0.34, 0.3], [0.34, 0.5, 0.36]]) block(g, -r, r, y0, y1, -r, r, 0x6d6b66)
          for (const [list, c] of [[[[0.5, 0.17], [0.75, 0.12], [0.9, 0.2]], dark], [[[0.9, 0.3], [2.5, 0.1]], steel_], [[[2.5, 0.16], [2.62, 0.2], [2.9, 0.16]], dark], [[[2.9, 0.26], [3.25, 0.4], [3.29, 0.44], [3.6, 0.04]], steel_]])
            g.skin(list.map(([y, r]) => [[-r, y, r], [r, y, r], [r, y, -r], [-r, y, -r]]), c)
          put(u, 0, w, 0)
          for (let i = 0; i < 4; i++) {
            const t = (i * PI) / 2,
              [p, q] = [sin(t), cos(t)]
            g.limb([[0, 2.6, 0, 0.025], [p * 0.3, 3.02, q * 0.3, 0.022], [p * 0.62, 3.0, q * 0.62, 0.022], [p * 0.74, 2.72, q * 0.74, 0.03]], steel_, 5)
            lit.turned([[2.3, 0.05], [2.36, 0.15], [2.5, 0.2], [2.64, 0.15], [2.72, 0.05]].map(([y, r]) => [y, r, r, u + p * 0.74, w + q * 0.74]), 0xf6f3ea, 9)
          }
          hold(u - 0.42, u + 0.42, w - 0.42, w + 0.42, 3)
        }
        put()
        
        // plants with leaves like swords in dark pots
        for (const u of [-P - 2.9, -P + 2.9, -2.9, 2.9, P - 2.9, P + 2.9]) {
          const w = 10.4
          g.turned([[0.06, 0.2], [0.1, 0.3], [0.42, 0.38], [0.5, 0.4], [0.52, 0.3]].map(([y, r]) => [y, r, r, u, w]), 0x4a2a22, 9)
          for (let i = 0; i < 13; i++) {
            const t = i * 2.4,
              r = 0.18 + (i % 4) * 0.1,
              h = 1.35 - (i % 4) * 0.16
            g.skin([[0.5, 0.045, 0.05], [0.5 + h * 0.55, 0.06, r * 0.75], [0.5 + h, 0.004, r * 1.7]].map(([y, q, o]) => [[u + o * cos(t) + q * sin(t), y, w + o * sin(t) - q * cos(t)], [u + (o + 0.02) * cos(t), y - 0.02, w + (o + 0.02) * sin(t)], [u + o * cos(t) - q * sin(t), y, w + o * sin(t) + q * cos(t)], [u + (o - 0.02) * cos(t), y + 0.02, w + (o - 0.02) * sin(t)]]), i % 3 ? 0x5f8f3a : 0x7fae4c)
          }
        }
        
        // ---- the fence: white posts with a lantern under a pointed hat, iron bars between them, two ways in ----
        const post = (u, w) => {
            g.box(u, 0.12, w, 0.46, 0.5, 0.46, shade)
            g.box(u, 0.9, w, 0.3, 1.2, 0.3, 0xe7edf2)
            g.box(u, 1.52, w, 0.44, 0.1, 0.44, white)
            for (const p of [-0.11, 0.11]) for (const q of [-0.11, 0.11]) g.box(u + p, 1.74, w + q, 0.06, 0.36, 0.06, white)
            lit.box(u, 1.74, w, 0.14, 0.3, 0.14, 0xfff0c8)
            g.turned([[1.9, 0.27], [1.96, 0.28], [2.02, 0.19], [2.2, 0.1], [2.44, 0.02]].map(([y, r]) => [y, r, r, u, w]), 0xd5dfe8, 8)
          },
          iron = ([u0, w0], [u1, w1]) => {
            const l = hypot(u1 - u0, w1 - w0),
              t = atan2(-(w1 - w0), u1 - u0),
              n = Math.round(l / 0.32)
            g.box((u0 + u1) / 2, 0.12, (w0 + w1) / 2, l, 0.44, 0.3, shade, t)
            for (const y of [0.46, 1.14, 1.3]) g.box((u0 + u1) / 2, y, (w0 + w1) / 2, l, 0.05, 0.05, 0x8b9094, t)
            for (let i = 1; i < n; i++) g.skin([0.38, 1.3].map((y) => [0, 1, 2].map((m) => [mix(u0, u1, i / n) + 0.02 * cos(m * 2.1), y, mix(w0, w1, i / n) - 0.02 * sin(m * 2.1)])), 0x9aa0a4, false)
            shut([[u0 - 0.15, w0 - 0.15], [u1 + 0.15, w0 - 0.15], [u1 + 0.15, w1 + 0.15], [u0 - 0.15, w1 + 0.15]], 1.3)
          },
          line = (...list) => list.forEach((p, i) => (post(...p), i && iron(list[i - 1], p)))
        for (const q of [-1, 1]) {
          iron([q * 0.95, G], [q * 2.9, G])
          line([q * 2.9, G], [q * 4.1, G])
          post(q * 5.9, G)
          post(q * 4.1, G - 1.4)
          post(q * 5.9, G - 1.4)
          iron([q * 5.9, G], [q * 7, G])
          iron([q * 8.9, G], [q * 11, G])
        }
        line([-11, G], [-14.5, G], [-18, G], [-21.5, G], [-25, G], [-25, G - 4.9], [-25, G - 9.8], [-25, G - 14.7], [-25, G - 19.6], [-25, G - 24.9], [-25, G - 30.2])
        line([11, G], [13.7, G], [16.4, G], [16.4, G - 5], [16.4, G - 10], [16.4, G - 15.1])
        // the blue board on it
        g.box(1.95, 0.9, G + 0.2, 1.7, 0.8, 0.05, 0x4a46b0)
        title(ink, 'book', s.text, 1.95, 0.54, 1.26, G + 0.23, 1.5, 0xf4f4f6, { sizes: [1, 0.72], most: 0.26 })
        
        // ---- three slender dark pavilions in it ----
        for (const [u, w] of [[0, G], [-7.95, G], [7.95, G]]) {
          const red_ = 0xc8402c,
            stone = 0x4c3f3a
          for (const p of [-0.85, 0.85]) for (const q of [-0.85, 0.85]) {
            block(g, u + p - 0.16, u + p + 0.16, 0, 3.05, w + q - 0.16, w + q + 0.16, stone)
            block(g, u + p - 0.21, u + p + 0.21, 0, 0.4, w + q - 0.21, w + q + 0.21, stone)
            g.quad(...[[-1, 0.4], [1, 0.4], [1, 3], [-1, 3]].map(([m, y]) => [u + p - Math.sign(p) * 0.168, y, w + q - Math.sign(p) * m * 0.15]).reverse(), red_)
          }
          block(g, u - 1.05, u + 1.05, 2.86, 3.06, w - 1.05, w + 1.05, red_)
          g.turned([[3.0, 1.9], [3.14, 2.02], [3.3, 1.94], [3.42, 1.62]].map(([y, r]) => [y, r, r, u, w]), stone, 4)
          // (round storeys with ribs, smaller and smaller)
          const S = [[3.4, 1.56], [3.66, 1.3], [3.9, 1.06], [4.12, 0.86], [4.34, 0.68], [4.62, 0.48]]
          for (const [y, r] of S) g.turned([[y, r * 0.92], [y + 0.07, r * 1.05], [y + 0.16, r * 1.05], [y + 0.25, r * 0.84]].map(([h, q]) => [h, q, q, u, w]), 0x5a4b44, 10)
          g.turned([[4.84, 0.3], [5.0, 0.62], [5.12, 0.66], [5.28, 0.34], [5.5, 0.3], [5.6, 0.42], [5.72, 0.28], [5.95, 0.24], [6.03, 0.34], [6.14, 0.2], [6.45, 0.16], [6.52, 0.24], [6.62, 0.13], [6.95, 0.1], [7.0, 0.16], [7.08, 0.08], [9.5, 0.015]].map(([y, r]) => [y, r, r, u, w]), stone, 9)
          for (const p of [-1, 1]) for (const q of [-1, 1]) hold(u + p * 0.85 - 0.25, u + p * 0.85 + 0.25, w + q * 0.85 - 0.25, w + q * 0.85 + 0.25, 3)
        }

        
        // ---- ท้าวเวสสุวรรณ with the red face at the west end, on two steps, the bowl for the joss sticks before him ----
        {
          const u = -22,
            w = 7.4
          block(g, u - 1.5, u + 1.5, 0, 0.26, w - 1.2, w + 1.55, 0x5b3026)
          block(g, u - 1.15, u + 1.15, 0.26, 0.66, w - 1, w + 1.15, 0xb0904e)
          block(g, u - 1.2, u + 1.2, 0.66, 0.74, w - 1.05, w + 1.2, 0x5b3026)
          giant(g, u, 0.74, w, 0.96, 0, { skin: 0x46504c, face: 0xc4303a, hands: 0xc4303a, cloth: 0xa38f78, trim: 0xc79a4c, second: 0xb8322e, mosaic: [0x6f7f86, 0xb8463e, 0xd9cda8] })
          const v = w + 2.5
          for (let i = 0; i < 4; i++) g.limb([[u + 0.22 * cos(i * 1.57 + 0.78), 0.06, v + 0.22 * sin(i * 1.57 + 0.78), 0.06], [u + 0.25 * cos(i * 1.57 + 0.78), 0.5, v + 0.25 * sin(i * 1.57 + 0.78), 0.07]], 0x2e2624, 5)
          g.turned([[0.48, 0.34], [0.56, 0.36], [0.6, 0.24], [0.74, 0.3], [1.02, 0.42], [1.14, 0.45], [1.16, 0.38]].map(([y, r]) => [y, r, r, u, v]), 0x9a6a30, 12)
          g.turned([[1.14, 0.37], [1.17, 0.36]].map(([y, r]) => [y, r, r, u, v]), 0xb9b2a6, 10)
          joss(place, u, 1.3, v)
          hold(u - 1.5, u + 1.5, w - 1.2, w + 1.55, 5)
        }
      },

      // ---- หลวงปู่ทวด of the same temple, black with a golden cloth over his shoulder, on a golden lotus over a house of glass at
      // the head of a broad flight of steps to the street; beside him the long turquoise house of the monks, and behind that the
      // green ท้าวเวสสุวรรณ with four arms on his rock, a tiger and a golden deer at his feet ----
      thuat(g, ink, b, s, { place, hull, lit, level, shut, hold, park, spot }) {
        s.painted = true
        for (let i = 0; i < 7; i++) if (dice(i, 72, 5) < 0.6) park(-8.5 - i * 3, -4, dice(i, 72, 6) < 0.6 ? 1 : -1)
        for (const [u, w, r] of [[-8, -14, 3.4], [-26, 2, 4.4], [24, -20.5, 3.2]]) tree(spot, u, w, r)
        
        const white = 0xe9ebe8,
          post_ = 0xd3e0ec,
          iron = 0xb4babf,
          gold = 0xe0b12f,
          dark = 0x25272a,
          stone = [0x807a6e, 0x8b8578],
          L1 = 2.7, // the landing with the railings
          L2 = 3.7, // the floor of the house of glass
          R = 6.35, // its roof
          W = 4.45
        block(hull, -W, W, -1, L2, -8.6, -0.9, white)
        block(hull, -W, W, -1, L1, -0.9, 2.9, white)
        block(hull, -W - 0.08, W + 0.08, L1 - 0.14, L1 + 0.004, -0.9, 2.98, 0xc9ccc8)
        paving(g, -W, W, -0.3, 2.95, 8, 3, L1 + 0.016, 0xb1ada2, 0x8f8b81, 0.03)
        // the steps: a broad flight up to the landing, a narrow one on to the door
        const foot = down(hull, -3.9, 3.9, 2.95, L1, level, stone, 0.3, 0.17)
        for (const t of [-1, 1]) hull.skin([t * 3.9, t * 4.15].sort((p, q) => p - q).map((u) => [[2.9, L1], [foot[0], foot[1] + 0.16], [foot[0], foot[1] - 1], [2.9, -1]].map(([w, y]) => [u, y, w])), white)
        for (let i = 0; i < 6; i++) block(hull, -1.45, 1.45, L1 - 0.1, L2 - (i * (L2 - L1)) / 6, -0.9 + i * 0.3 - (i ? 0.02 : 0.4), -0.6 + i * 0.3, stone[i % 2])
        hold(-4.3, 4.3, 2.9, foot[0], L1)
        shut([[-W, -8.6], [W, -8.6], [W, 2.95], [-W, 2.95]], L2)
        
        // handrails of steel: at both sides and in the middle
        const rail = (x, [z0, y0], [z1, y1], n) => {
          for (const h of [0.5, 0.92]) g.limb([[x, y0 + h, z0, 0.028], [x, y1 + h, z1, 0.028]], iron, 6)
          for (let i = 0; i <= n; i++) g.limb([[x, mix(y0, y1, i / n) - 0.05, mix(z0, z1, i / n), 0.024], [x, mix(y0, y1, i / n) + 0.92, mix(z0, z1, i / n), 0.024]], iron, 5)
        }
        for (const x of [-3.8, -0.14, 0.14, 3.8]) rail(x, [3.05, L1], [foot[0] - 0.1, foot[1] + 0.1], 4)
        for (const x of [-1.4, 0, 1.4]) rail(x, [-0.75, L2 - 0.05], [0.9, L1 + 0.05], 2)
        // the railings on the landing: white posts, steel bars with half circles over them
        const posts_ = [[-4.2, 2.72], [-1.75, 2.72], [1.75, 2.72], [4.2, 2.72], [-4.2, -0.5], [4.2, -0.5], [-4.2, 1.1], [4.2, 1.1]]
        for (const [u, w] of posts_) {
          block(g, u - 0.17, u + 0.17, L1, L1 + 1.35, w - 0.17, w + 0.17, post_)
          block(g, u - 0.24, u + 0.24, L1 + 1.3, L1 + 1.42, w - 0.24, w + 0.24, white)
        }
        const bars = ([u0, w0], [u1, w1]) => {
          const l = hypot(u1 - u0, w1 - w0),
            at = (f, y) => [mix(u0, u1, f), L1 + y, mix(w0, w1, f)],
            n = Math.round(l / 0.2),
            m = Math.round(l / 0.75)
          for (const y of [0.14, 0.62, 1.02]) g.limb([[...at(0, y), 0.022], [...at(1, y), 0.022]], iron, 5)
          for (let i = 1; i < n; i++) g.limb([[...at(i / n, 0.14), 0.01], [...at(i / n, 0.62), 0.01]], iron, 3)
          for (let i = 0; i < m; i++)
            for (let k = 0; k < 5; k++) {
              const p = (q) => at((i + 0.5 - 0.5 * cos((q * PI) / 5)) / m, 1.02 + 0.28 * sin((q * PI) / 5))
              g.limb([[...p(k), 0.014], [...p(k + 1), 0.014]], iron, 4)
            }
        }
        bars([-4, 2.72], [-1.95, 2.72])
        bars([1.95, 2.72], [4, 2.72])
        for (const t of [-1, 1]) {
          bars([t * 4.2, 2.5], [t * 4.2, 1.3])
          bars([t * 4.2, 0.9], [t * 4.2, -0.3])
        }
        // lamps on black poles
        for (const [u, w, y] of [[-4.3, 3.1, L1], [4.3, 3.1, L1], [-1.9, -0.75, L2], [1.9, -0.75, L2], [-4.2, -7.9, R], [4.2, -7.9, R]]) {
          g.limb([[u, y - 0.3, w, 0.04], [u, y + 2.5, w, 0.03]], 0x1d2022, 6)
          lit.turned([[2.46, 0.05], [2.52, 0.14], [2.64, 0.18], [2.77, 0.14], [2.83, 0.05]].map(([h, r]) => [y + h, r, r, u, w]), 0xf6f3ea, 8)
        }
        
        // ---- the house of glass, over its door the black board with the words that one says to him ----
        for (const u of [-3.35, -1.15, 1.15, 3.35]) block(g, u - 0.15, u + 0.15, L2, R, -2.3, -2, post_)
        for (const u of [-3.35, 3.35]) for (const w of [-4.9, -8]) block(hull, u - 0.15, u + 0.15, L2, R, w - 0.15, w + 0.15, post_)
        block(hull, -3.4, 3.4, L2, R, -8.15, -7.95, white)
        for (const [u, w, x, z] of [[-2.25, -2.12, 1.9, 0.03], [2.25, -2.12, 1.9, 0.03], [-3.38, -3.5, 0.03, 2.6], [3.38, -3.5, 0.03, 2.6], [-3.38, -6.45, 0.03, 2.8], [3.38, -6.45, 0.03, 2.8]]) b(u, L2 + 1.28, w, x, 2.5, z, 'glass')
        // (its doors stand open)
        for (const t of [-1, 1]) {
          b(t * 1.03, L2 + 1.25, -2.65, 0.03, 2.4, 0.9, 'glass')
          block(g, t * 1.03 - 0.03, t * 1.03 + 0.03, L2 + 0.02, L2 + 2.5, -3.14, -3.08, iron)
        }
        block(g, -3.2, 3.2, L2, L2 + 0.02, -7.95, -2.3, 0xc7c9c4)
        block(g, -1.6, 1.6, L2, L2 + 0.75, -7.6, -6.4, 0x5a2a20)
        seated(g, 0, L2 + 0.75, -7, 0.85, 0, 0xd6a638)
        for (const t of [-1, 1]) g.turned([[0, 0.12], [0.1, 0.2], [0.3, 0.24], [0.42, 0.14], [0.5, 0.2], [0.9, 0.3], [1.2, 0.05]].map(([y, r]) => [L2 + y, r, r, t * 2.3, -7]), [0x5f8f3a, 0xc8567a][(t + 1) / 2], 7)
        block(hull, -3.75, 3.75, R, R + 0.3, -8.4, -1.65, 0xdfe3e2)
        block(g, -3.45, 3.45, R - 0.16, R + 0.52, -1.66, -1.58, 0xdfe3e2)
        block(g, -3.36, 3.36, R - 0.08, R + 0.44, -1.6, -1.55, 0x1b1f24)
        title(ink, 'book', s.text, 0, R - 0.06, R + 0.42, -1.54, 6.3, 0xf0c64a, { most: 0.3 })
        
        // ---- the lotus: two rows of golden petals; and he himself ----
        const Q = R + 0.3,
          at = [0, -4.9],
          wide = 2.8,
          deep = 1.85,
          ring = (list, c, n, wave) => hull.turned(list.map(([y, r]) => [Q + y, r * wide, r * deep, 0, at[1]]), c, n, wave)
        ring([[0, 0.98], [0.12, 0.99], [0.16, 0.9], [0.5, 0.92], [0.9, 0.93], [0.94, 0.9]], 0xb98a1e, 30)
        for (const [n, y0, y1, out, turn] of [[22, 0.42, 0.98, 1.04, 0], [22, 0.46, 0.02, 1.05, 0.5]])
          for (let i = 0; i < n; i++) {
            const t = ((i + turn) / n) * 2 * PI,
              p = (d, f, r) => [wide * r * cos(t + d), Q + mix(y0, y1, f), at[1] - deep * r * sin(t + d)],
              e = PI / n,
              top_ = y1 > y0,
              leaf_ = [p(-e, 0, 0.95), p(e, 0, 0.95), p(e * 1.06, 0.4, out - 0.02), p(e * 0.74, 0.76, out - 0.01), p(0, 1, out - 0.04), p(-e * 0.74, 0.76, out - 0.01), p(-e * 1.06, 0.4, out - 0.02)],
              belly = p(0, 0.48, out + 0.035)
            for (let k = 0; k < 7; k++) {
              const [u, v] = [leaf_[k], leaf_[(k + 1) % 7]]
              hull.tri(belly, ...(top_ ? [u, v] : [v, u]), k === 3 || k === 4 ? 0xf0cd58 : k ? gold : 0xb98a1e)
            }
          }
        
        const k = 2.92
        monk(hull, 0, Q + 0.94, at[1], k, 0, dark, { sash: 0xe6ba36, eye: true, n: 22 })
        ball(hull, 0.02 * k, Q + 0.94 + 0.53 * k, at[1] + 0.4 * k, 0.17 * k, 0xe9c04a, 16, 0.85)
        
        // ---- the monks' house: white below, turquoise boards above, red roofs ----
        {
          const [x0, x1, z0, z1] = [7.4, 40.6, -6.6, 7.6],
            green = 0x62b5a3,
            line = 0x4c9a8a,
            roof = [0x9c4a44, 0x92433e],
            rim = 0x6b3531,
            H = 7.1
          block(hull, x0 + 1, x1 - 1, -1, 3.5, z0 + 1, z1 - 1, 0xe3ddcf)
          block(hull, x0 + 0.7, x1 - 0.7, 3.5, H, z0 + 0.7, z1 - 0.7, green)
          for (let i = 1; i < 12; i++) {
            const y = 3.9 + i * 0.27
            for (const z of [z0 + 0.69, z1 - 0.69]) z > 0 ? g.quad([x0 + 0.7, y, z], [x1 - 0.7, y, z], [x1 - 0.7, y + 0.03, z], [x0 + 0.7, y + 0.03, z], line) : g.quad([x1 - 0.7, y, z], [x0 + 0.7, y, z], [x0 + 0.7, y + 0.03, z], [x1 - 0.7, y + 0.03, z], line)
            for (const x of [x0 + 0.69, x1 - 0.69]) x < 20 ? g.quad([x, y, z0 + 0.7], [x, y, z1 - 0.7], [x, y + 0.03, z1 - 0.7], [x, y + 0.03, z0 + 0.7], line) : g.quad([x, y, z1 - 0.7], [x, y, z0 + 0.7], [x, y + 0.03, z0 + 0.7], [x, y + 0.03, z1 - 0.7], line)
          }
          // the lean-to between the floors, all round
          for (const [p, q, c, d] of [[[x0 - 0.5, z1 + 0.5], [x1 + 0.5, z1 + 0.5], [x1 - 0.7, z1 - 0.7], [x0 + 0.7, z1 - 0.7]], [[x1 + 0.5, z1 + 0.5], [x1 + 0.5, z0 - 0.5], [x1 - 0.7, z0 + 0.7], [x1 - 0.7, z1 - 0.7]], [[x1 + 0.5, z0 - 0.5], [x0 - 0.5, z0 - 0.5], [x0 + 0.7, z0 + 0.7], [x1 - 0.7, z0 + 0.7]], [[x0 - 0.5, z0 - 0.5], [x0 - 0.5, z1 + 0.5], [x0 + 0.7, z1 - 0.7], [x0 + 0.7, z0 + 0.7]]]) {
            const y = (v, h) => [v[0], h, v[1]]
            hull.quad(y(p, 3.15), y(q, 3.15), y(c, 3.95), y(d, 3.95), roof[0])
            hull.quad(y(q, 3.05), y(p, 3.05), y(d, 3.85), y(c, 3.85), 0x77706a)
            hull.quad(y(p, 3.03), y(q, 3.03), y(q, 3.17), y(p, 3.17), rim)
          }
          for (const z of [z0 + 0.66, z1 - 0.66]) {
            const t = Math.sign(z)
            rowOf(8, x0 + 2.6, x1 - 2.6, (x) => {
              block(g, x - 1.35, x + 1.35, 4.5, 6.2, z - 0.03, z + 0.03, 0xe7e9e6)
              for (const u of [-0.66, 0.66]) {
                block(g, x + u - 0.58, x + u + 0.58, 4.6, 6.1, z - t * 0.01, z + t * 0.05, 0xb9c3c8)
                for (let i = -3; i <= 3; i++) g.box(x + u + i * 0.16, 5.35, z + t * 0.055, 0.05, 1.44, 0.02, 0xdde2e3)
              }
            })
            // (below: dark openings with a grille, white piers between them)
            rowOf(9, x0 + 2.9, x1 - 2.9, (x) => {
              block(g, x - 1.4, x + 1.4, 1.1, 2.75, z - t * 0.38, z - t * 0.31, 0x3a332f)
              for (let i = -6; i <= 6; i++) g.box(x + i * 0.22, 1.92, z - t * 0.28, 0.035, 1.65, 0.035, 0x7b5046)
              for (const y of [1.16, 1.9, 2.7]) g.box(x, y, z - t * 0.28, 2.8, 0.04, 0.04, 0x7b5046)
            })
          }
          // (the end towards him: a louvre in the gable, a door of red boards)
          block(g, x0 + 0.62, x0 + 0.7, 7.3, 8.3, -0.1, 1.1, 0x3f7f73)
          for (let i = 0; i < 6; i++) g.box(x0 + 0.6, 7.38 + i * 0.16, 0.5, 0.05, 0.05, 1.1, 0x7fc4b5)
          block(g, x0 + 0.92, x0 + 1, 0, 2.5, 1.2, 3.6, 0xb5482e)
          block(g, x0 + 0.62, x0 + 0.7, 4.6, 6.1, -2.4, -0.2, 0xb9c3c8)
          block(g, x0 + 0.62, x0 + 0.7, 4.6, 6.1, 1.3, 3.5, 0xb9c3c8)
          longRoof(hull, x0 - 0.5, x1 + 0.5, H - 0.25, 10.6, (z1 - z0) / 2 + 0.5, roof, rim, { z: (z0 + z1) / 2, n: 16, horns: 0 })
          for (const x of [x0 + 0.7, x1 - 0.7]) for (const q of [1, -1]) hull.tri([x, H - 0.1, 0.5 - q * 6.4 * (x < 20 ? 1 : -1) * -1], [x, 10.3, 0.5], [x, H - 0.1, 0.5 + q * 6.4 * (x < 20 ? 1 : -1) * -1], green)
          shut([[x0 + 1, z0 + 1], [x1 - 1, z0 + 1], [x1 - 1, z1 - 1], [x0 + 1, z1 - 1]], 9)
        }
        
        // ---- the green giant behind it looks into the court of the temple ----
        {
          const [u, w] = [22, -14.2],
            y = level(u, w),
            out = (x, v, z) => [u - x, y + v, w - z] // (he faces the other way)
          // the wall behind him
          block(hull, u - 9, u + 9, y - 0.5, y + 1.9, w + 1.9, w + 2.1, 0xded7c6)
          block(hull, u - 9.05, u + 9.05, y + 1.9, y + 2, w + 1.84, w + 2.16, 0xc9c1ae)
          // his rock of field stones, blue tiles round its top
          hull.turned([[-0.4, 2.3, 1.75], [0.5, 2.15, 1.6], [1.15, 2, 1.45], [1.3, 1.9, 1.4]].map(([h, p, q]) => [y + h, p, q, u, w]), 0x6f665b, 14)
          for (let i = 0; i < 76; i++) {
            const t = (i * 2.399963) % (2 * PI),
              h = ((i * 0.7549) % 1) * 1.12,
              f = 1 - h * 0.07
            g.turned([[-0.16, 0.12], [-0.07, 0.21], [0.07, 0.2], [0.17, 0.08]].map(([v, r]) => [y + 0.14 + h + v, r, r, u + 2.16 * f * cos(t), w - 1.6 * f * sin(t)]), [0x8d8376, 0xa39a8b, 0x756b5f, 0xb0a590][i % 4], 6)
          }
          block(g, u - 1.85, u + 1.85, y + 1.28, y + 1.42, w - 1.35, w + 1.3, 0xb9b0a2)
          for (const z of [w - 1.37, w + 1.32]) for (let i = 0; i < 12; i++) g.box(u - 1.7 + i * 0.309, y + 1.35, z, 0.27, 0.13, 0.03, i % 2 ? 0x2f4f9a : 0x27407f)
          giant(g, u, y + 1.42, w + 0.25, 0.98, PI, { skin: 0x1f7f6b, face: 0x1f8a72, cloth: 0x3f9a8c, trim: 0xd6a63c, second: 0x3a2a2a, arms: 4, mosaic: [0xb9747c, 0xd9cdb0, 0x4a7fb0, 0xa8556a] })
          // red cloths on the club, flowers, a black board with his prayer
          for (const [v, c] of [[1.0, 0xc8282c], [1.35, 0xd6454a], [0.75, 0x9c3a5a]]) {
            const [p, h, q] = out(0, 1.42 + v, 0.48)
            g.turned([[-0.16, 0.2], [0, 0.24], [0.14, 0.17]].map(([d, r]) => [h + d, r, r, p, q]), c, 7)
          }
          for (const t of [-1, 1]) {
            const [p, , q] = out(t * 0.95, 0, 1.15)
            g.turned([[1.42, 0.16], [1.7, 0.2], [1.74, 0.14]].map(([h, r]) => [y + h, r, r, p, q]), 0x8a2f4a, 8)
            for (let i = 0; i < 7; i++) ball(g, p + 0.17 * cos(i * 2.4), y + 1.86 + (i % 3) * 0.09, q + 0.17 * sin(i * 2.4), 0.09, i % 3 ? 0xc22f3a : 0x3f7a35, 5)
          }
          g.at(...out(-2.9, 0, 1.3), 1.5, PI + 0.5)
          YEARS[2](g)
          g.at(...out(2.75, 0, 1.0), 1, PI - 0.5)
          four(g, 0xd6a42e, { l: 0.42, r: 0.17, h: 0.82, n: [1.28, 0.5], head: 0.13, long: 0.2, snout: 0.06, thin: 0.7, tail: [[0, 0.9, -0.5, 0.05], [0, 0.8, -0.6, 0.02]] })
          for (const t of [-1, 1]) {
            g.limb([[t * 0.06, 1.38, 0.46, 0.025], [t * 0.16, 1.62, 0.4, 0.02], [t * 0.2, 1.84, 0.46, 0.006]], 0xd6a42e, 5)
            g.limb([[t * 0.14, 1.56, 0.41, 0.018], [t * 0.1, 1.7, 0.54, 0.005]], 0xd6a42e, 4)
            g.limb([[t * 0.1, 1.34, 0.44, 0.04], [t * 0.22, 1.42, 0.42, 0.012]], 0xd6a42e, 4, 0.5)
          }
          g.at()
          // the table for the offerings, the bowl
          const [p, , q] = out(0, 0, 2.9)
          block(g, p - 1, p + 1, y + 0.72, y + 0.8, q - 0.35, q + 0.35, 0x8e9498)
          for (const t of [-1, 1]) block(g, p + t * 0.9 - 0.04, p + t * 0.9 + 0.04, y, y + 0.72, q - 0.3, q + 0.3, 0x6a7074)
          censer(g, p - 1.9, y, q - 0.2, 0.85)
          joss(place, p - 1.9, y + 1.3, q - 0.2)
          for (let i = 0; i < 9; i++) g.turned([[0.8, 0.045], [1.0, 0.05], [1.04, 0.02]].map(([h, r]) => [y + h, r, r, p - 0.8 + i * 0.2, q + (i % 2) * 0.16 - 0.08]), [0xc8282c, 0xe9b93a, 0xd8567a][i % 3], 5)
          hold(u - 2.3, u + 2.3, w - 1.7, w + 1.7, 3)
          hold(u - 9, u + 9, w + 1.85, w + 2.15, 2)
        }
      },

      // ---- a station of the cable car: z runs along the ropes to the other one. deck: how high the platform is ----
      ropeway(g, ink, b, s, { hull, level, hold }) {
        const D = deckHigh(s),
          W = 8.6,
          back = -13,
          white = 0xf1f2ee,
          steel = 0xdfe4e6,
          blue = 0x2f6ea5,
          dark = 0x3b444b,
          floor = 0xb9bab4,
          tall = D > 3,
          joined = !Number.isFinite(s.deck),
          rear = joined ? back - 6.5 : back,
          lows = [-W, 0, W].flatMap((u) => [back, -6, 0, 4.5].map((w) => level(u, w))),
          low = min(...lows) - 1
        // the house under it, with the way in at the back; or only the base
        block(hull, -W, W, low, D - 0.3, rear, -1.2, tall ? white : 0xa9aba6)
        block(hull, -W - 0.15, W + 0.15, D - 0.3, D, rear - 0.15, -1.2, floor)
        if (tall) {
          for (let y = 1.2; y + 2 < D - 0.3; y += 3.1) {
            for (const t of [-1, 1])
              for (let w = back + 1.2; w < -2.6; w += 2.6) {
                block(g, t * W - 0.04, t * W + 0.04, y - 0.1, y + 1.7, w - 0.1, w + 1.9, blue)
                b(t * (W + 0.05), y + 0.8, w + 0.9, 0.05, 1.5, 1.7, 'glass')
              }
            for (let u = -7.2; u < 7; u += 2.7)
              if (!joined && (y > 3 || Math.abs(u + 0.9) > 2.4)) {
                block(g, u - 0.1, u + 1.9, y - 0.1, y + 1.7, back - 0.04, back + 0.04, blue)
                b(u + 0.9, y + 0.8, back - 0.05, 1.7, 1.5, 0.05, 'glass')
              }
            block(hull, -W - 0.06, W + 0.06, y - 0.75, y - 0.55, rear - 0.06, -1.1, blue)
          }
          if (!joined) {
            block(g, -2, 2, 0, 2.7, back - 0.06, back + 0.02, dark)
            for (const u of [-0.95, 0.95]) b(u, 1.35, back - 0.08, 1.75, 2.5, 0.05, 'glass')
            block(hull, -3, 3, 2.9, 3.1, back - 2.6, back, blue)
            for (const u of [-2.7, 2.7]) g.limb([[u, level(u, back - 2.4) - 0.3, back - 2.4, 0.09], [u, 2.9, back - 2.4, 0.09]], steel, 6)
          }
        }
        // the platform reaches out between and beside the two cabins
        for (const [p, q] of [[-W, -4.35], [-1.65, 1.65], [4.35, W]]) {
          block(hull, p, q, tall ? D - 0.6 : low, D, -1.25, 4.5, floor)
          block(g, p, q, D, D + 0.02, 4.1, 4.4, 0xe8c12f)
          if (tall) for (const u of [p + 0.3, q - 0.3]) block(hull, u - 0.22, u + 0.22, low, D - 0.5, 3.8, 4.25, white)
        }
        // steel posts and the vault of the roof
        for (const t of [-1, 1]) for (const w of [back + 0.5, -4.4, 4]) {
          hull.limb([[t * (W - 0.35), D, w, 0.17], [t * (W - 0.35), D + 6.3, w, 0.17]], steel, 8)
          g.limb([[t * (W - 0.35), D + 4.6, w, 0.09], [t * (W - 2.6), D + 6.9, w, 0.09]], steel, 5)
        }
        const vault = (z, lift = 0) => [
          ...Array.from({ length: 11 }, (_, i) => [9.5 * (1 - i / 5), D + 6.2 + 2.1 * (1 - (1 - i / 5) ** 2) + lift, z]),
          ...Array.from({ length: 11 }, (_, i) => [-9.5 * (1 - i / 5), D + 6.02 + 2.1 * (1 - (1 - i / 5) ** 2) + lift, z]),
        ]
        {
          const [p, q] = [vault(back - 0.9), vault(6.3)]
          for (let i = 0; i < 22; i++) {
            const m = (i + 1) % 22
            hull.quad(p[i], p[m], q[m], q[i], i < 10 ? [blue, 0x3a7cb5][i % 2] : white)
          }
          for (const [ring, out] of [[q, 1], [p, 0]])
            for (let i = 0; i < 10; i++) {
              const c = [ring[i], ring[i + 1], ring[20 - i], ring[21 - i]]
              hull.quad(...(out ? c : c.reverse()), steel)
            }
          for (const w of [back + 0.5, -4.4, 4]) for (let i = 0; i < 10; i++) {
            const c = vault(w, -0.12)
            g.limb([[...c[i], 0.1], [...c[i + 1], 0.1]], steel, 5)
          }
        }
        // the great wheel the rope runs round, its motor, and the rails that take the cabins in
        const H = D + 5.4
        g.turned([[H - 0.16, 3], [H - 0.1, 3.06], [H, 2.94], [H + 0.1, 3.06], [H + 0.16, 3]].map(([y, r]) => [y, r, r, 0, -3.4]), 0xe2b32c, 28)
        g.turned([[H - 0.3, 0.5], [H + 0.75, 0.42]].map(([y, r]) => [y, r, r, 0, -3.4]), dark, 12)
        block(g, -W + 0.3, W - 0.3, H + 0.5, H + 0.85, -3.7, -3.1, steel)
        for (const t of [-1, 1]) {
          block(g, t * 3 - 0.12, t * 3 + 0.12, H + 0.5, H + 0.8, -3.4, 5.6, steel)
          for (const w of [1.4, 4.8]) g.limb([[t * 3, H + 0.65, w, 0.07], [t * 3, D + 7.9 - 0.02 * 9, w, 0.07]], steel, 5)
          // railings round the platform (the cabins' doors are left open)
          g.railing(t < 0 ? [-W + 0.1, D, back + 4.8] : [W - 0.1, D, back + (tall && !joined ? 7.4 : 4.8)], [t * (W - 0.1), D, 4.4], steel, { h: 1, post: 2, bars: 0.4, thick: 0.08 })
          g.railing(t < 0 ? [-W + 0.1, D, 4.4] : [4.45, D, 4.4], t < 0 ? [-4.45, D, 4.4] : [W - 0.1, D, 4.4], steel, { h: 1, post: 2, bars: 0.4, thick: 0.08 })
        }
        g.railing([-1.6, D, 4.4], [1.6, D, 4.4], steel, { h: 1, post: 2, bars: 0.4, thick: 0.08 })
        // (the side of it that lies open where it reaches the forecourt at a slant)
        if (joined) g.railing([-W + 0.1, D, back - 5.2], [-W + 0.1, D, back + 0.1], steel, { h: 1, post: 2, bars: 0.4, thick: 0.08 })
        // the waiting room behind, of glass
        for (const [x, z, w, d] of [[0, back + 0.15, 2 * W - 0.6, 0.2], [0, back + 4.6, 2 * W - 0.6, 0.16]]) {
          const gaps = z > back + 1 || joined ? [[-W + 0.3, -1.2], [1.2, W - 0.3]] : [[-W + 0.3, W - 0.3]]
          for (const [p, q] of gaps) {
            block(hull, p, q, D, D + 0.9, z - d / 2, z + d / 2, white)
            b((p + q) / 2, D + 2, z, q - p, 2.2, 0.08, 'glass')
            block(g, p, q, D + 3.05, D + 3.3, z - d / 2, z + d / 2, blue)
            for (let i = 0; i <= 4; i++) block(g, p + ((q - p) * i) / 4 - 0.05, p + ((q - p) * i) / 4 + 0.05, D + 0.9, D + 3.1, z - d / 2, z + d / 2, white)
          }
        }
        for (const t of [-1, 1]) for (const w of [back + 1.4, back + 3.2]) {
          block(g, t * 2.6, t * 6.6, D + 0.4, D + 0.5, w - 0.22, w + 0.22, 0x9a6a3e)
          for (const u of [3, 6.2]) block(g, t * u - 0.05, t * u + 0.05, D, D + 0.4, w - 0.18, w + 0.18, dark)
        }
        // stairs up to a high one, along its side
        if (tall && !joined) {
          const u0 = W + 0.1,
            u1 = W + 2,
            top = back + 5.4
          let n = 0
          while (n < 120 && D - (n + 1) * 0.17 > level((u0 + u1) / 2, top + 1.9 + (n + 0.5) * 0.28)) n++
          block(hull, W - 0.1, u1, D - 0.25, D, top, top + 1.9, floor)
          for (let i = 0; i < n; i++) {
            const h = D - (i + 1) * 0.17,
              w = top + 1.9 + i * 0.28
            block(g, u0, u1, h - 0.22, h, w - 0.02, w + 0.28, i % 2 ? 0xc4c5bf : floor)
          }
          const end = top + 1.9 + n * 0.28,
            f = D - n * 0.17
          for (const u of [u0, u1]) {
            g.skin([u - 0.06, u + 0.06].map((x) => [[top + 1.9, D], [end, f], [end, f - 0.5], [top + 1.9, D - 0.5]].map(([w, y]) => [x, y, w])), blue)
            g.railing([u, D - 0.05, top + 1.9], [u, f - 0.05, end], steel, { h: 1, post: 2, bars: 0.45, thick: 0.08 })
          }
          for (const w of [0.34, 0.68]) for (const u of [u0 + 0.1, u1 - 0.1]) hull.limb([[u, level(u, mix(top + 1.9, end, w)) - 0.4, mix(top + 1.9, end, w), 0.12], [u, mix(D, f, w) - 0.3, mix(top + 1.9, end, w), 0.12]], steel, 6)
          g.railing([u1, D, top], [u1, D, top + 1.9], steel, { h: 1, post: 2, bars: 0.45, thick: 0.08 })
          g.railing([W, D, top], [u1, D, top], steel, { h: 1, post: 2, bars: 0.45, thick: 0.08 })
        }
        // its name: at the back where people come in, and to the front for those who arrive
        for (const turn of [0, PI]) {
          const z = turn ? -(back - 0.95) : 6.35
          hull.at(0, 0, 0, 1, turn)
          block(hull, -6.2, 6.2, D + 5.55, D + 7.15, z, z + 0.16, white)
          block(hull, -6.2, 6.2, D + 5.45, D + 5.57, z, z + 0.2, 0xe2b32c)
          ink.at(0, 0, 0, 1, turn)
          title(ink, 'heavy', s.text.slice(0, 2), 0, D + 5.6, D + 7.1, z + 0.17, 11.4, 0x1f4f8a, { most: 0.74, sizes: [1, 0.6] })
        }
        hull.at()
        ink.at()
        hold(-W, W, joined ? back + 0.5 : back, 4.5, D)
      },
    }
  })(),
)
// the wall under the end of a gabled roof: a triangle across x
function sheetAcross2(q, x, y0, y1, z, half, color) {
  q.tri([x, y0, z + half], [x, y0, z - half], [x, y1, z], color)
  q.tri([x, y0, z - half], [x, y0, z + half], [x, y1, z], color)
}

// ---- กระเช้าลอยฟ้าหาดใหญ่: two cabins for eight that pass each other half way, on ropes over two pylons (about 525 m) ----
const CABLE = { gauge: 3, rope: 5.4, trip: 150, rest: 24 }
// how high a station's platform is over its ground, in metres: given, or level with the terrace of a landmark
const deckHigh = ({ at, deck }) => (Number.isFinite(deck) ? deck : ((l) => (l._y + 0.1 * l._k - hillAt(...at)) * MPU - 0.02)(town.landmarks.find((l) => l.kind === deck)))
function cableCar({ from, to, pylons }, cables) {
  const m = 1 / MPU,
    ends = [from, to].map((s) => [s.at[0], hillAt(...s.at) + (deckHigh(s) + CABLE.rope) * m, s.at[1]]),
    [p, q] = ends,
    long = hypot(q[0] - p[0], q[2] - p[2]),
    a = atan2(q[0] - p[0], q[2] - p[2]),
    line = (f) => [mix(p[0], q[0], f), mix(p[1], q[1], f), mix(p[2], q[2], f)],
    // the ropes hang a little between what carries them
    held = [0, ...pylons, 1],
    sag = (f) => {
      const i = held.findIndex((v) => f <= v) || 1,
        [u, v] = [held[i - 1], held[i]],
        t = (f - u) / (v - u)
      return 4 * t * (1 - t) * 0.016 * (v - u) * long
    },
    rope = (f) => {
      const [x, y, z] = line(f)
      return [x, y - sag(f), z]
    }
  for (const f of pylons) {
    const [x, y, z] = line(f),
      ground = hillAt(x, z),
      H = (y - ground) / m - 0.25,
      g = carving(),
      steel = 0xd3d8da
    g.box(0, -0.6, 0, 2.6, 2.2, 2.6, 0xb2b0a8)
    g.turned([[0.4, 0.95], [H - 1.2, 0.5], [H - 0.3, 0.5]], steel, 10)
    g.box(0, H - 0.75, 0, 2 * CABLE.gauge + 1.6, 0.55, 0.6, steel)
    for (const t of [-1, 1]) {
      // the shoe the rope lies on, and a little platform for who greases it
      g.limb([[t * CABLE.gauge, H - 0.25, -1.9, 0.14], [t * CABLE.gauge, H + 0.06, -0.7, 0.16], [t * CABLE.gauge, H + 0.06, 0.7, 0.16], [t * CABLE.gauge, H - 0.25, 1.9, 0.14]], 0x6a7278, 6)
      g.box(t * (CABLE.gauge + 0.95), H - 0.42, 0, 0.9, 0.08, 2.4, 0xe2b32c)
      for (const w of [-1.15, 1.15]) g.box(t * (CABLE.gauge + 1.36), H + 0.1, w, 0.05, 1, 0.05, 0xe2b32c)
      g.box(t * (CABLE.gauge + 1.36), H + 0.58, 0, 0.05, 0.05, 2.35, 0xe2b32c)
      g.limb([[t * 0.35, H - 1.6, 0, 0.12], [t * 2.2, H - 0.8, 0, 0.12]], steel, 5)
    }
    for (let y1 = 1.5; y1 < H - 1.4; y1 += 0.42) g.box(0, y1, -(mix(0.95, 0.5, y1 / H) + 0.16), 0.5, 0.05, 0.05, 0x7c848a)
    for (const t of [-1, 1]) g.limb([[t * 0.25, 1.2, -1.08, 0.03], [t * 0.25, H - 1.2, -0.68, 0.03]], 0x7c848a, 4)
    frame(x, z, a, ground, m)(0, 0, 0, 1, 1, 1, 0xffffff, g.done())
    stakes.push({ x, z, r: 1.1 * m, y: ground, h: H * m })
    rects.push({ x, z, c: 1, s: 0, hw: 0.09, hd: 0.09, ou: 0, ow: 0 })
  }
  // (nothing grows into the ropes near the stations)
  for (const [f, l] of [[0.04, 0.5], [0.95, 0.6]]) {
    const [x, , z] = line(f)
    rects.push({ x, z, c: cos(a), s: sin(a), hw: 0.14, hd: l, ou: 0, ow: 0 })
  }
  // what the map shows of the ropes; the driver sees finer ones (frontage.js)
  const n = 24,
    g = carving()
  for (const t of [-1, 1])
    for (let i = 0; i < n; i++) {
      const [u, v] = [rope(i / n), rope((i + 1) / n)],
        o = t * CABLE.gauge * m
      g.limb([[u[0] + cos(a) * o - p[0], u[1] - p[1], u[2] - sin(a) * o - p[2], 0.0032], [v[0] + cos(a) * o - p[0], v[1] - p[1], v[2] - sin(a) * o - p[2], 0.0032]], 0x3a4046, 4)
    }
  const geo = g.done()
  geo.userData.map = true
  frame(p[0], p[2], 0, p[1], 1)(0, 0, 0, 1, 1, 1, 0xffffff, geo)
  // (two for each cabin to run on, and one that pulls it)
  const hang = (wire) => {
    for (const t of [-1, 1])
      for (let i = 1; i < held.length; i++) {
        const [u, v] = [held[i - 1], held[i]],
          [p0, p1] = [line(u), line(v)],
          deep = 0.016 * (v - u) * long,
          steps = Math.ceil((v - u) * 40)
        for (const [o, y, thick] of [[-0.25, 0, 0.0007], [0.25, 0, 0.0007], [0, -0.32, 0.0005]]) {
          const d = (t * CABLE.gauge + o) * m
          wire(p0[0] + cos(a) * d, p0[1] + y * m, p0[2] - sin(a) * d, p1[0] + cos(a) * d, p1[1] + y * m, p1[2] - sin(a) * d, deep * (y ? 1.06 : 1), thick, steps)
        }
      }
  }
  cables.push({ a, rope, held, long, side: CABLE.gauge * m, hang })
}
// a cabin, hanging from the rope at 0, 0, 0
function cabin8() {
  const g = carving(),
    body = 0xe9692c,
    white = 0xf4f4f0,
    glass = 0x4f7482,
    dark = 0x343c42,
    ring = (w, d, y, r = 0.4) =>
      [[1, -1], [-1, -1], [-1, 1], [1, 1]].flatMap(([u, v], k) => [0, 1, 2].map((i) => {
        const t = ((k + i / 2) * PI) / 2
        return [u * (w / 2 - r) + r * cos(t), y, v * (d / 2 - r) - r * sin(t)]
      }))
  const floor = -CABLE.rope
  g.at(0, floor, 0)
  g.skin([ring(1.9, 1.7, 0), ring(2.25, 2.05, 0.14), ring(2.3, 2.1, 0.95)], body)
  g.skin([ring(2.26, 2.06, 0.95), ring(2.12, 1.94, 1.95)], glass, false)
  g.skin([ring(2.16, 1.98, 1.93), ring(2.1, 1.92, 2.2), ring(1.5, 1.3, 2.34)], white)
  for (const [u, v] of [[1, -1], [-1, -1], [-1, 1], [1, 1]]) g.limb([[u * 1.02, 0.95, v * 0.92, 0.07], [u * 0.95, 1.96, v * 0.86, 0.07]], white, 5)
  for (const t of [-1, 1]) {
    // the door on the side of the platform, and its posts
    for (const w of [-0.42, 0.42]) g.box(t * 1.1, 1.2, w, 0.07, 2, 0.06, white)
    g.box(t * 1.12, 1.2, 0, 0.06, 2, 0.03, dark)
    g.box(0, 0.62, t * 1.06, 1.3, 0.16, 0.05, white)
  }
  // the arm up to the rope and the carriage that runs on it
  g.limb([[0, 2.3, 0, 0.12], [0, 3, 0, 0.1], [0, 5.1, 0, 0.09]], dark, 7)
  g.box(0, 5.32, 0, 0.26, 0.22, 2.1, 0x6a7278)
  for (const w of [-0.8, -0.28, 0.28, 0.8]) g.limb([[-0.07, 5.5, w, 0.16], [0.07, 5.5, w, 0.16]], dark, 9)
  return g.done()
}
// how far a cabin has come at a time: it starts softly, glides, and rests at the stations
function cabinAt(time) {
  const quick = drive ? 1 : 0.34, // (on the map the day goes faster)
    trip = CABLE.trip * quick,
    rest = CABLE.rest * quick,
    t = time % (2 * (trip + rest)),
    half = t % (trip + rest),
    s = min(1, half / trip),
    r = 0.07,
    f = s < r ? (s * s) / (2 * r * (1 - r)) : s > 1 - r ? 1 - (1 - s) ** 2 / (2 * r * (1 - r)) : (s - r / 2) / (1 - r)
  return t < trip + rest ? f : 1 - f
}
