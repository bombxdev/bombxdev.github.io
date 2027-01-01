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
    // a stone lion that sits
    function lion(q, x, y, z, k, color, dark, turn = 0) {
      const at = nest(q, x, y, z, k, turn)
      at()
      q.box(0, 0.25, 0, 0.9, 0.5, 1.3, dark)
      q.turned([[0.5, 0.36, 0.5, 0, -0.1], [0.9, 0.37, 0.42, 0, -0.06], [1.35, 0.27, 0.27, 0, 0.08]], color, 8)
      for (const s of [-1, 1]) q.limb([[s * 0.2, 1.2, 0.25, 0.13], [s * 0.2, 0.55, 0.42, 0.12]], color, 5)
      ball(q, 0, 1.5, 0.12, 0.38, dark, 8)
      ball(q, 0, 1.52, 0.26, 0.29, color, 8)
      q.box(0, 1.42, 0.55, 0.28, 0.2, 0.2, color)
      q.at()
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
