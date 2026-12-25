// ---- the fish of the canals: what they like, how they take a bait, how hard they fight, and what they look like ----
// (fishing.js is the fishing itself)
const BAITS = [
    { id: 'worm', name: 'ไส้เดือน', ink: 0xa8564a },
    { id: 'bread', name: 'ขนมปัง', ink: 0xe6cf9c },
    { id: 'shrimp', name: 'กุ้งฝอย', ink: 0xdba890 },
    { id: 'hopper', name: 'ตั๊กแตน', ink: 0x86b33f },
  ],
  // how far under the float the hook hangs
  DEPTHS = [
    { name: 'ตื้น', d: 0.02 },
    { name: 'กลางน้ำ', d: 0.04 },
    { name: 'หน้าดิน', d: 0.063 },
  ]
// a bite is a list of steps [what the float does, how long, how well the hook sits if you strike then]
const roll = (a, b) => a + Math.random() * (b - a),
  to01 = (v) => clamp(v, 0, 1),
  pecks = (least, most, deep) => Array.from({ length: Math.floor(roll(least, most + 1)) }, () => [['tap', roll(0.14, 0.24), 0.12, deep * roll(0.7, 1.3)], ['rest', roll(0.18, 0.75), 0.04]]).flat()
const BITES = {
  // small pecks, then it makes off with it
  peck: () => [...pecks(2, 5, 0.34), ['slide', roll(0.7, 1.2), 0.72], ['sink', 1.5, 0.96]],
  // pecks, and then it lifts the lead: the float comes up and lies down
  lift: () => [...pecks(2, 4, 0.22), ['lift', roll(1.1, 1.5), 0.92]],
  // one or two hard tugs, then straight down
  tug: () => [['tap', 0.24, 0.3, 0.75], ['rest', roll(0.25, 0.6), 0.05], ...(Math.random() < 0.5 ? [['tap', 0.26, 0.4, 0.9], ['rest', roll(0.2, 0.4), 0.05]] : []), ['sink', 1.25, 0.95]],
  // no asking: gone
  grab: () => [['sink', 0.35, 0.8], ['run', 1.9, 0.96]],
  // slow and steady
  drag: () => [['lean', roll(0.7, 1.3), 0.22], ['slide', roll(1, 1.7), 0.62], ['sink', 2.3, 0.95]],
  // a trembling, that is all
  shiver: () => [['shake', roll(0.5, 0.9), 0.14], ['rest', roll(0.2, 0.5), 0.05], ['shake', roll(0.4, 0.6), 0.3], ['dip', 0.85, 0.88]],
  haul: () => [['tap', 0.3, 0.35, 0.9], ['run', 2.3, 0.96]],
  // it walks away with it
  creep: () => [['lean', 0.8, 0.12], ['creep', roll(1.8, 2.8), 0.34], ['creep', 3, 0.88]],
  still: () => [['tap', 0.3, 0.2, 0.35], ['rest', roll(0.5, 1.1), 0.25], ['lean', 1.9, 0.85]],
  // a thing, not a fish
  thing: () => [['lean', 1.2, 0.5], ['slow', 5, 0.98]],
}
// eats: by bait; deep: near the surface, half way, at the bottom; home: how common in each kind of water; dusk: how much
// more (or less) it feeds then. kg: from small to a trophy, k: grams of a cubic centimetre of its length; pull: how much
// of what the line bears it takes to hold it, swim: how fast it is (u/s), wind: how long it lasts (s).
// Its shape, in lengths of its body from the snout to the root of the tail: the line of the back and of the belly
const FISHES = [
  {
    id: 'nil', name: 'ปลานิล', note: 'อึดและกินง่าย ตอดสั้น ๆ หลายทีก่อนลากทุ่นหนี', bite: 'peck', kg: [0.1, 1.4], k: 0.019,
    eats: { worm: 0.9, bread: 1, shrimp: 0.3, hopper: 0.2 }, deep: [0.5, 1, 0.8], home: { river: 0.8, canal: 1.1, pond: 1.2, market: 1 }, dusk: 0.8, pull: 0.5, swim: 0.075, wind: 9, jumps: 0.04,
    top: [[0, 0.005], [0.06, 0.07], [0.18, 0.155], [0.35, 0.21], [0.52, 0.2], [0.72, 0.13], [0.88, 0.068], [1, 0.06]], low: [[0, -0.012], [0.08, -0.07], [0.2, -0.13], [0.4, -0.185], [0.6, -0.16], [0.8, -0.085], [0.92, -0.055], [1, -0.055]],
    tail: ['cut', 0.25, 0.16], up: [[[0.27, 0], [0.31, 0.07], [0.5, 0.085], [0.7, 0.1], [0.81, 0.14], [0.87, 0.03], [0.875, 0]]], down: [[[0.62, 0], [0.65, 0.06], [0.77, 0.11], [0.82, 0.03], [0.825, 0]]], pelvic: 0.17, side: 0.2,
    ink: [0x59645a, 0x9aa598, 0xe0ddd0], fin: 0x6b6862, rim: 0xb5553f, eye: [0.095, 0.06, 0.021, 0xc9a24a], gill: 0.27, scale: 0.042, wide: 0.17,
    mark: (x, v) => x > 0.24 && [0x39423c, 0.34 * to01((sin(x * 50) - 0.1) * 1.4) * to01(1.2 + v)],
  },
  {
    id: 'tapian', name: 'ปลาตะเพียนขาว', note: 'เกล็ดเงินวาว ชอบเหยื่อแป้ง เวลากินทุ่นจะลอยเอนขึ้นมา', bite: 'lift', kg: [0.08, 1.1], k: 0.017,
    eats: { worm: 0.4, bread: 1.2, shrimp: 0.1, hopper: 0.3 }, deep: [0.5, 1.1, 0.7], home: { river: 1.1, canal: 0.9, pond: 0.8, market: 1 }, dusk: 0.8, pull: 0.48, swim: 0.085, wind: 8, jumps: 0.02,
    top: [[0, 0], [0.1, 0.075], [0.22, 0.15], [0.4, 0.215], [0.56, 0.185], [0.76, 0.1], [0.9, 0.06], [1, 0.056]], low: [[0, -0.012], [0.1, -0.07], [0.25, -0.145], [0.44, -0.18], [0.62, -0.155], [0.78, -0.09], [1, -0.05]],
    tail: ['fork', 0.3, 0.2], up: [[[0.4, 0], [0.44, 0.15], [0.5, 0.12], [0.58, 0.05], [0.62, 0]]], down: [[[0.7, 0], [0.73, 0.09], [0.8, 0.05], [0.86, 0]]], pelvic: 0.15, side: 0.17,
    ink: [0x7d8b93, 0xd6dcdd, 0xf7f6ef], fin: 0xc7c0a0, rim: 0xcf9a4a, eye: [0.085, 0.035, 0.024, 0xe6e0cc], gill: 0.23, scale: 0.05, wide: 0.13, shine: 1.5,
  },
  {
    id: 'mor', name: 'ปลาหมอไทย', note: 'ตัวเล็กแต่สู้เกินตัว กระตุกแรงแล้วดิ่ง ระวังหนามตำมือ', bite: 'tug', kg: [0.04, 0.28], k: 0.02,
    eats: { worm: 1.2, bread: 0.2, shrimp: 0.7, hopper: 1 }, deep: [0.7, 1, 0.6], home: { river: 0.4, canal: 1, pond: 1.1, market: 0.4 }, dusk: 1.1, pull: 0.34, swim: 0.07, wind: 7, jumps: 0.03,
    top: [[0, 0], [0.08, 0.065], [0.2, 0.12], [0.4, 0.155], [0.6, 0.15], [0.8, 0.11], [1, 0.075]], low: [[0, -0.02], [0.1, -0.08], [0.3, -0.135], [0.55, -0.145], [0.8, -0.095], [1, -0.065]],
    tail: ['round', 0.24, 0.14], up: [[[0.22, 0], [0.26, 0.05], [0.5, 0.06], [0.74, 0.055], [0.86, 0.09], [0.92, 0.02], [0.925, 0]]], down: [[[0.54, 0], [0.58, 0.045], [0.78, 0.05], [0.88, 0.075], [0.93, 0.02], [0.935, 0]]], pelvic: 0.12, side: 0.16,
    ink: [0x4b4730, 0x8a7a4c, 0xcdb67e], fin: 0x5f5636, rim: 0x7d6a3c, eye: [0.105, 0.045, 0.026, 0xb8642c], gill: 0.27, scale: 0.046, wide: 0.19,
    mark: (x, v) => (x > 0.9 ? [0x1b180f, 0.8 * to01(1.6 - hypot((x - 0.965) / 0.028, v / 0.42))] : [0x3b3720, 0.24 * to01(sin(x * 44 + 0.6 * sin(v * 5)) * 1.3)]),
  },
  {
    id: 'chon', name: 'ปลาช่อน', note: 'นักล่าริมตลิ่ง ฮุบแล้ววิ่งทันที ชอบกระโดดสะบัดเบ็ด', bite: 'grab', kg: [0.35, 2.6], k: 0.009, banks: true,
    eats: { worm: 0.35, bread: 0, shrimp: 1.1, hopper: 1 }, deep: [1.2, 0.8, 0.4], home: { river: 0.5, canal: 0.8, pond: 1, market: 0.3 }, dusk: 1.2, pull: 0.72, swim: 0.105, wind: 15, jumps: 0.4,
    top: [[0, 0], [0.07, 0.042], [0.2, 0.074], [0.38, 0.09], [0.62, 0.085], [0.86, 0.056], [1, 0.05]], low: [[0, -0.018], [0.1, -0.05], [0.25, -0.074], [0.46, -0.084], [0.72, -0.068], [1, -0.045]],
    tail: ['round', 0.17, 0.09], up: [[[0.31, 0], [0.34, 0.055], [0.6, 0.065], [0.86, 0.065], [0.945, 0.045], [0.96, 0]]], down: [[[0.52, 0], [0.55, 0.045], [0.8, 0.05], [0.92, 0.035], [0.94, 0]]], pelvic: 0.07, side: 0.13,
    ink: [0x34342a, 0x68664c, 0xddd6bf], fin: 0x4c4a38, rim: 0x35332a, eye: [0.075, 0.022, 0.011, 0xb5863c], gill: 0.25, scale: 0.024, wide: 0.17,
    mark: (x, v) => x > 0.14 && v < 0.5 && [0x1f1e17, 0.7 * to01((sin(x * 46 + v * 2.2) + 0.7 * motley(x * 26, v * 3) - 0.35) * 2) * to01(1.5 + v * 1.6)],
  },
  {
    id: 'duk', name: 'ปลาดุกอุย', note: 'หากินหน้าดิน ยิ่งพลบค่ำยิ่งกินดี ลากทุ่นจมช้า ๆ', bite: 'drag', kg: [0.15, 1.3], k: 0.0075,
    eats: { worm: 1.3, bread: 0.15, shrimp: 0.8, hopper: 0.3 }, deep: [0.05, 0.35, 1.3], home: { river: 0.7, canal: 1, pond: 1.1, market: 0.6 }, dusk: 2.2, pull: 0.56, swim: 0.07, wind: 15, jumps: 0,
    top: [[0, 0], [0.05, 0.04], [0.18, 0.07], [0.32, 0.08], [0.6, 0.068], [0.85, 0.044], [1, 0.034]], low: [[0, -0.02], [0.1, -0.05], [0.25, -0.074], [0.45, -0.074], [0.7, -0.055], [1, -0.03]],
    tail: ['round', 0.13, 0.065], up: [[[0.3, 0], [0.33, 0.05], [0.6, 0.056], [0.9, 0.046], [0.985, 0]]], down: [[[0.47, 0], [0.51, 0.04], [0.8, 0.046], [0.95, 0.032], [0.985, 0]]], pelvic: 0.05, side: 0.1,
    ink: [0x35322d, 0x6a5a41, 0xdcbd72], fin: 0x4a4136, rim: 0x3c352c, eye: [0.082, 0.026, 0.0075, 0x8f8a74], gill: 0.22, scale: 0, wide: 0.17,
    whisk: [[0.03, 0.012, -0.1, 0.12], [0.02, 0, -0.16, 0.03], [0.03, -0.025, -0.1, -0.1], [0.05, -0.035, -0.02, -0.12]],
    mark: (x, v) => x > 0.28 && [0xe9e2c4, 0.5 * to01((sin(x * 70) - 0.86) * 9) * to01((sin(v * 11) - 0.35) * 3)],
  },
  {
    id: 'kradi', name: 'ปลากระดี่หม้อ', note: 'ตัวเล็กปากเล็ก ทุ่นแค่สั่นระริก ต้องตวัดไว', bite: 'shiver', kg: [0.015, 0.07], k: 0.018,
    eats: { worm: 0.7, bread: 0.6, shrimp: 0.2, hopper: 0.1 }, deep: [1.3, 0.8, 0.2], home: { river: 0.2, canal: 0.7, pond: 1, market: 0.5 }, dusk: 0.8, pull: 0.18, swim: 0.05, wind: 3.6, jumps: 0,
    top: [[0, 0.03], [0.1, 0.085], [0.25, 0.15], [0.46, 0.2], [0.66, 0.185], [0.86, 0.115], [1, 0.075]], low: [[0, 0.01], [0.1, -0.06], [0.25, -0.145], [0.5, -0.2], [0.7, -0.18], [0.88, -0.11], [1, -0.065]],
    tail: ['fork', 0.24, 0.13], up: [[[0.44, 0], [0.48, 0.09], [0.55, 0.15], [0.61, 0.06], [0.63, 0]]], down: [[[0.27, 0], [0.35, 0.05], [0.6, 0.07], [0.86, 0.095], [0.96, 0.04], [0.98, 0]]], pelvic: 0, side: 0.15, thread: 0.62,
    ink: [0x6d8794, 0xaac0c6, 0xd9ded5], fin: 0x9cb0b0, rim: 0xc9a65c, eye: [0.105, 0.045, 0.028, 0xb8462c], gill: 0.25, scale: 0.032, wide: 0.1,
    mark: (x, v) => [0x26343d, max(0.85 * to01(1.9 - hypot((x - 0.5) / 0.028, (v - 0.02) / 0.15)), 0.85 * to01(1.9 - hypot((x - 0.965) / 0.025, v / 0.34)), 0.16 * to01(sin(x * 62 - v * 3 + sin(v * 6)) * 1.5))],
  },
  {
    id: 'salid', name: 'ปลาสลิด', note: 'ญาติตัวโตของกระดี่ ตากแดดเดียวทอดอร่อย', bite: 'shiver', kg: [0.05, 0.24], k: 0.016,
    eats: { worm: 0.3, bread: 1, shrimp: 0.1, hopper: 0.1 }, deep: [1.2, 0.9, 0.2], home: { river: 0.2, canal: 0.5, pond: 1.1, market: 0.3 }, dusk: 0.9, pull: 0.3, swim: 0.06, wind: 5.5, jumps: 0,
    top: [[0, 0.02], [0.1, 0.075], [0.25, 0.14], [0.46, 0.185], [0.66, 0.17], [0.86, 0.105], [1, 0.07]], low: [[0, 0], [0.1, -0.06], [0.25, -0.135], [0.5, -0.185], [0.7, -0.165], [0.88, -0.1], [1, -0.06]],
    tail: ['fork', 0.22, 0.13], up: [[[0.44, 0], [0.48, 0.1], [0.54, 0.17], [0.61, 0.07], [0.64, 0]]], down: [[[0.3, 0], [0.37, 0.05], [0.6, 0.065], [0.86, 0.085], [0.96, 0.04], [0.98, 0]]], pelvic: 0, side: 0.16, thread: 0.7,
    ink: [0x5a6240, 0x96996a, 0xd4cfa4], fin: 0x7d7f58, rim: 0x98905e, eye: [0.1, 0.035, 0.026, 0xc08a3c], gill: 0.25, scale: 0.032, wide: 0.1,
    mark: (x, v) => [0x23261a, max(0.72 * to01(1.5 - Math.abs(v - 0.06) / (0.1 + 0.05 * sin(x * 40))) * to01((motley(x * 22, 3) + 0.72) * 2.2), 0.24 * to01(sin(x * 56 + v * 5) * 1.5))],
  },
  {
    id: 'kod', name: 'ปลากดเหลือง', note: 'ปลาพื้นถิ่นของคลองอู่ตะเภา เอาไปทำแกงส้มหรือทอด', bite: 'drag', kg: [0.25, 3], k: 0.0085,
    eats: { worm: 1, bread: 0.05, shrimp: 1.3, hopper: 0.2 }, deep: [0.05, 0.4, 1.3], home: { river: 1.3, canal: 0.25, pond: 0.05, market: 0.6 }, dusk: 2, pull: 0.7, swim: 0.085, wind: 18, jumps: 0,
    top: [[0, 0], [0.1, 0.05], [0.25, 0.096], [0.38, 0.115], [0.6, 0.097], [0.8, 0.064], [1, 0.05]], low: [[0, -0.02], [0.1, -0.05], [0.3, -0.085], [0.5, -0.085], [0.75, -0.056], [1, -0.045]],
    tail: ['fork', 0.26, 0.15], up: [[[0.32, 0], [0.35, 0.14], [0.42, 0.1], [0.48, 0]], [[0.58, 0], [0.66, 0.05], [0.82, 0.04], [0.87, 0]]], down: [[[0.67, 0], [0.71, 0.075], [0.79, 0.03], [0.82, 0]]], pelvic: 0.09, side: 0.14,
    ink: [0x59583a, 0xa08f4f, 0xecd98c], fin: 0x9a8a58, rim: 0xb59a5a, eye: [0.115, 0.045, 0.015, 0xd9c98a], gill: 0.25, scale: 0, wide: 0.16,
    whisk: [[0.04, 0.02, 0.06, 0.09], [0.03, 0, 0.36, -0.07], [0.04, -0.03, 0.12, -0.13], [0.06, -0.04, 0.02, -0.1]],
    mark: (x, v) => [0x5e5a3c, 0.35 * to01(1.4 - Math.abs(v - 0.12) / 0.12) * to01(x * 5 - 1)],
  },
  {
    id: 'sawai', name: 'ปลาสวาย', note: 'ตัวใหญ่แรงเยอะ ชอบรวมฝูงหน้าวัดรอขนมปัง', bite: 'haul', kg: [0.9, 6.5], k: 0.0095,
    eats: { worm: 0.15, bread: 1.1, shrimp: 0.2, hopper: 0.1 }, deep: [1, 1, 0.5], home: { river: 0.45, canal: 0.1, pond: 0.3, market: 1.3 }, dusk: 1, pull: 0.86, swim: 0.1, wind: 26, jumps: 0.05,
    top: [[0, 0], [0.1, 0.066], [0.25, 0.112], [0.4, 0.122], [0.65, 0.1], [0.85, 0.06], [1, 0.05]], low: [[0, -0.02], [0.12, -0.072], [0.3, -0.118], [0.5, -0.118], [0.75, -0.07], [1, -0.045]],
    tail: ['fork', 0.25, 0.16], up: [[[0.3, 0], [0.33, 0.15], [0.4, 0.09], [0.43, 0]], [[0.79, 0], [0.82, 0.03], [0.86, 0]]], down: [[[0.54, 0], [0.59, 0.08], [0.78, 0.055], [0.9, 0]]], pelvic: 0.09, side: 0.15,
    ink: [0x3a4955, 0xa3b3ba, 0xf5f4ee], fin: 0x5d676c, rim: 0x3f464a, eye: [0.1, 0.012, 0.018, 0xe2ddc8], gill: 0.23, scale: 0, wide: 0.17, shine: 1.2,
    whisk: [[0.03, -0.005, 0.1, -0.05], [0.05, -0.04, 0.05, -0.07]],
    mark: (x, v) => [0x42525c, 0.34 * max(to01(1.5 - Math.abs(v - 0.2) / 0.1), to01(1.5 - Math.abs(v + 0.28) / 0.08)) * to01(x * 5 - 1)],
  },
  {
    id: 'kung', name: 'กุ้งก้ามกราม', note: 'คีบเหยื่อแล้วเดินหนีช้า ๆ ต้องยกเบา ๆ ไม่งั้นหลุดก้าม', bite: 'creep', kg: [0.04, 0.38], k: 0.011, soft: 0.5, prawn: true,
    eats: { worm: 0.9, bread: 0.1, shrimp: 1, hopper: 0 }, deep: [0, 0.15, 1.2], home: { river: 1, canal: 0.1, pond: 0, market: 0.35 }, dusk: 1.5, pull: 0.24, swim: 0.04, wind: 8, jumps: 0,
    top: [[0, 0.005], [0.12, 0.05], [0.3, 0.075], [0.45, 0.07], [0.7, 0.058], [1, 0.03]], low: [[0, -0.005], [0.12, -0.05], [0.3, -0.066], [0.45, -0.055], [0.7, -0.05], [1, -0.022]],
    tail: ['round', 0.14, 0.09], up: [], down: [], pelvic: 0, side: 0,
    ink: [0x3f6484, 0x7f9aa6, 0xc9cfc0], fin: 0x4a6f92, rim: 0xd98a4a, eye: [0.09, 0.05, 0.014, 0x1a1c20], gill: 0, scale: 0, wide: 0.1,
    whisk: [[0.05, 0, -0.62, 0.2], [0.05, -0.01, -0.62, -0.24]],
    mark: (x) => x > 0.42 && [0x24405a, 0.55 * to01((sin(x * 62) - 0.72) * 5)],
  },
  {
    id: 'bu', name: 'ปลาบู่ทราย', note: 'ซุ่มนิ่งอยู่ก้นคลอง ทุ่นขยับนิดเดียวแล้วเอนค้าง', bite: 'still', kg: [0.08, 0.9], k: 0.0125, banks: true,
    eats: { worm: 0.5, bread: 0, shrimp: 1, hopper: 0.1 }, deep: [0, 0.2, 1], home: { river: 0.7, canal: 0.5, pond: 0.3, market: 0.4 }, dusk: 1.5, pull: 0.42, swim: 0.07, wind: 7, jumps: 0,
    top: [[0, 0.01], [0.08, 0.05], [0.25, 0.096], [0.45, 0.11], [0.7, 0.088], [1, 0.062]], low: [[0, -0.03], [0.12, -0.075], [0.35, -0.1], [0.6, -0.09], [1, -0.056]],
    tail: ['round', 0.27, 0.12], up: [[[0.31, 0], [0.34, 0.075], [0.43, 0.05], [0.46, 0]], [[0.54, 0], [0.57, 0.085], [0.74, 0.085], [0.8, 0]]], down: [[[0.6, 0], [0.63, 0.06], [0.76, 0.055], [0.8, 0]]], pelvic: 0.1, side: 0.17,
    ink: [0x54402d, 0x937654, 0xd0ba93], fin: 0x7d654a, rim: 0x5a4632, eye: [0.105, 0.05, 0.018, 0xc79a4c], gill: 0.29, scale: 0.02, wide: 0.19,
    mark: (x, v) => [0x2f2216, 0.7 * to01((motley(x * 11, v * 2.4) + 0.5 * sin(x * 21) - 0.12) * 2.2)],
  },
  {
    id: 'krasup', name: 'ปลากระสูบขีด', note: 'เสือแห่งลำน้ำ พุ่งชนเหยื่อแล้ววิ่งไม่หยุด', bite: 'haul', kg: [0.2, 2.4], k: 0.012,
    eats: { worm: 0.3, bread: 0, shrimp: 1, hopper: 1.2 }, deep: [1.3, 0.8, 0.1], home: { river: 0.9, canal: 0.15, pond: 0.1, market: 0.4 }, dusk: 1.2, pull: 0.74, swim: 0.12, wind: 15, jumps: 0.25,
    top: [[0, 0], [0.1, 0.06], [0.3, 0.122], [0.45, 0.138], [0.7, 0.09], [0.88, 0.054], [1, 0.052]], low: [[0, -0.02], [0.1, -0.06], [0.3, -0.11], [0.5, -0.12], [0.75, -0.07], [1, -0.045]],
    tail: ['fork', 0.29, 0.17], up: [[[0.42, 0], [0.46, 0.13], [0.53, 0.1], [0.6, 0]]], down: [[[0.7, 0], [0.73, 0.075], [0.8, 0.04], [0.84, 0]]], pelvic: 0.1, side: 0.14,
    ink: [0x6d7565, 0xc3c7b6, 0xf3efdf], fin: 0xc7835a, rim: 0xc23a22, eye: [0.095, 0.035, 0.019, 0xd9cf9c], gill: 0.24, scale: 0.038, wide: 0.14, shine: 1.2,
    mark: (x, v) => [0x17181a, 0.88 * to01(2.2 - Math.abs(x - 0.5 - v * 0.012) / 0.019) * to01(1.6 + v * 2.4)],
  },
  {
    id: 'lai', name: 'ปลาไหลนา', note: 'ชอบมุดรูริมตลิ่ง ดึงทุ่นจมช้า ๆ ตัวลื่นจับยาก', bite: 'drag', kg: [0.08, 0.7], k: 0.0011, banks: true, eel: true,
    eats: { worm: 1, bread: 0, shrimp: 0.4, hopper: 0.1 }, deep: [0, 0.2, 1], home: { river: 0.1, canal: 0.4, pond: 0.6, market: 0.1 }, dusk: 2.2, pull: 0.46, swim: 0.05, wind: 12, jumps: 0,
    top: [[0, 0.004], [0.03, 0.02], [0.1, 0.027], [0.4, 0.027], [0.75, 0.02], [0.95, 0.008], [1, 0.002]], low: [[0, -0.006], [0.04, -0.021], [0.1, -0.027], [0.4, -0.026], [0.75, -0.018], [0.95, -0.007], [1, -0.002]],
    tail: ['none', 0, 0], up: [], down: [], pelvic: 0, side: 0,
    ink: [0x5a4420, 0x9a7630, 0xe0b85a], fin: 0x5a4420, rim: 0x5a4420, eye: [0.028, 0.009, 0.0032, 0x2a2016], gill: 0.075, scale: 0, wide: 0.05, wave: [0.075, 11],
    mark: (x, v) => [0x2d2210, 0.4 * to01((motley(x * 70, v * 4) - 0.3) * 3)],
  },
]
// what else hangs on the hook now and then
const JUNK = [
  { id: 'shoe', name: 'รองเท้าแตะข้างเดียว', note: 'อีกข้างอยู่ไหนไม่รู้ อย่างน้อยคลองก็สะอาดขึ้น' },
  { id: 'bottle', name: 'ขวดพลาสติก', note: 'เก็บขึ้นมาทิ้งให้ถูกที่ คลองสะอาดขึ้นอีกนิด' },
].map((j) => ({ ...j, junk: true, bite: 'thing', kg: [0.1, 0.3], pull: 0.3, swim: 0, wind: 0.4, jumps: 0 }))
// blotches: smooth noise, -1 .. 1
function motley(x, y) {
  const i = Math.floor(x),
    j = Math.floor(y),
    f = smoothstep(x - i),
    g = smoothstep(y - j),
    at = (p, q) => {
      const s = sin(p * 127.1 + q * 311.7) * 43758.5453
      return (s - Math.floor(s)) * 2 - 1
    }
  return mix(mix(at(i, j), at(i + 1, j), f), mix(at(i, j + 1), at(i + 1, j + 1), f), g)
}
// a smooth line through points [x, y]
function through(pts) {
  const slope = pts.map((p, i) => {
    const a = pts[i - 1],
      b = pts[i + 1]
    if (!a || !b) return ((b || p)[1] - (a || p)[1]) / ((b || p)[0] - (a || p)[0] || 1)
    const l = (p[1] - a[1]) / (p[0] - a[0]),
      r = (b[1] - p[1]) / (b[0] - p[0])
    return l * r <= 0 ? 0 : (2 * l * r) / (l + r)
  })
  return (x) => {
    if (x <= pts[0][0]) return pts[0][1]
    for (let i = 1; i < pts.length; i++) {
      const [bx, by] = pts[i]
      if (x > bx) continue
      const [ax, ay] = pts[i - 1],
        h = bx - ax,
        t = (x - ax) / h,
        t2 = t * t,
        t3 = t2 * t
      return ay * (2 * t3 - 3 * t2 + 1) + slope[i - 1] * h * (t3 - 2 * t2 + t) + by * (3 * t2 - 2 * t3) + slope[i] * h * (t3 - t2)
    }
    return pts.at(-1)[1]
  }
}
const rgbOf = (c) => [(c >> 16) & 255, (c >> 8) & 255, c & 255],
  cssOf = (c, a = 1) => `rgba(${rgbOf(c)},${a})`
for (const s of FISHES) Object.assign(s, { back: through(s.top), under: through(s.low), shades: s.ink.map(rgbOf) })
const weightOf = (kg) => (kg < 1 ? `${Math.max(1, Math.round(kg * 1000))} กรัม` : `${kg.toFixed(2)} กก.`),
  lengthOf = (s, kg) => Math.cbrt((kg * 1000) / s.k)
// the colour of its skin at x along the body, v across it (1 on the back, -1 at the belly)
function skinAt(s, x, v) {
  const [back, side, belly] = s.shades,
    f = v > 0 ? smoothstep(to01((v - 0.12) / 0.7)) : smoothstep(to01((-v - 0.05) / 0.7)),
    to = v > 0 ? back : belly,
    c = side.map((q, i) => mix(q, to[i], f)),
    m = s.mark?.(x, v)
  if (m && m[1] > 0) {
    const ink = rgbOf(m[0])
    for (let i = 0; i < 3; i++) c[i] = mix(c[i], ink[i], min(1, m[1]))
  }
  return c
}
// a fin on the line `on`: its outline and its rays
function finOf(on, list, sign, lean) {
  const high = through(list),
    a = list[0][0],
    b = list.at(-1)[0],
    base = [],
    edge = []
  for (let i = 0; i <= 16; i++) {
    const x = mix(a, b, i / 16),
      h = max(0, high(x))
    base.push([x, on(x) - sign * 0.006])
    edge.push([x + h * lean, on(x) + sign * h])
  }
  return { base, edge }
}
function tailOf(s) {
  const [kind, l, h] = s.tail,
    top = s.back(1),
    low = s.under(1),
    mid = (top + low) / 2
  if (kind === 'none') return null
  const half =
    kind === 'fork' ? [[1 + l * 0.35, h * 0.62], [1 + l * 0.72, h * 0.95], [1 + l, h], [1 + l * 0.8, h * 0.6], [1 + l * 0.6, h * 0.25]]
    : kind === 'cut' ? [[1 + l * 0.35, h * 0.66], [1 + l * 0.8, h * 0.98], [1 + l * 0.97, h * 0.9], [1 + l, h * 0.45]]
    : [[1 + l * 0.3, h * 0.8], [1 + l * 0.62, h], [1 + l * 0.86, h * 0.75], [1 + l * 0.97, h * 0.38]]
  const end = kind === 'fork' ? [1 + l * 0.52, 0] : [1 + l, 0],
    up = [[0.985, top - mid], ...half].map(([x, y]) => [x, mid + y]),
    down = [[0.985, mid - low], ...half].map(([x, y]) => [x, mid - y]).reverse()
  return { root: [0.97, mid], edge: [...up, [end[0], mid], ...down] }
}
// ---- its picture, seen from the side, with the light on its scales ----
const fishPics = new Map()
function fishPicture(s, w = 640, h = 300) {
  const key = `${s.id} ${w}`
  if (fishPics.has(key)) return fishPics.get(key)
  const cv = document.createElement('canvas')
  cv.width = w
  cv.height = h
  const g = cv.getContext('2d')
  if (s.junk) paintJunk(g, s, w, h)
  else if (s.prawn) paintPrawn(g, s, w, h)
  else paintFish(g, s, w, h)
  fishPics.set(key, cv)
  return cv
}
function paintFish(g, s, w, h) {
  const long = 1 + s.tail[1],
    high = max(...s.top.map(([x, y]) => y + (s.up.some((f) => x > f[0][0] - 0.05 && x < f.at(-1)[0] + 0.05) ? 0.1 : 0))) + 0.02,
    whisk = max(0, ...(s.whisk || []).map((q) => -(q[0] + q[2]))),
    L = min((w * 0.93) / (long + whisk), (h * 0.44) / high),
    x0 = (w - (long - whisk) * L) / 2,
    y0 = h * 0.5,
    [amp, turns] = s.wave || [0, 0],
    bow = (x) => amp * sin(x * turns) * min(1, x * 5),
    P = ([x, y]) => [x0 + x * L, y0 - (y + bow(x)) * L],
    line = (pts, close) => {
      g.beginPath()
      pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...P(p)))
      if (close) g.closePath()
    },
    soft = (pts) => {
      // round through the middles of its edges
      g.beginPath()
      const q = pts.map(P)
      g.moveTo(...q[0])
      for (let i = 1; i < q.length - 1; i++) g.quadraticCurveTo(...q[i], (q[i][0] + q[i + 1][0]) / 2, (q[i][1] + q[i + 1][1]) / 2)
      g.lineTo(...q.at(-1))
      g.closePath()
    }
  g.lineJoin = g.lineCap = 'round'
  const fin = (base, edge, from, rays = 9) => {
    soft([...edge, ...[...base].reverse()])
    const [ax, ay] = P(base[Math.floor(base.length / 2)]),
      [bx, by] = P(edge[Math.floor(edge.length / 2)]),
      paint = g.createLinearGradient(ax, ay, bx, by)
    paint.addColorStop(0, cssOf(s.fin, 0.98))
    paint.addColorStop(0.65, cssOf(s.fin, 0.88))
    paint.addColorStop(1, cssOf(s.rim, 0.92))
    g.fillStyle = paint
    g.fill()
    g.save()
    g.clip()
    g.strokeStyle = 'rgba(20,18,14,0.28)'
    g.lineWidth = max(1, L * 0.003)
    for (let i = 0; i <= rays; i++) {
      const p = from || base[Math.round((i / rays) * (base.length - 1))],
        q = edge[Math.round((i / rays) * (edge.length - 1))]
      line([p, q])
      g.stroke()
    }
    g.restore()
    g.strokeStyle = 'rgba(20,18,14,0.4)'
    g.lineWidth = max(1, L * 0.0028)
    soft([...edge, ...[...base].reverse()])
    g.stroke()
  }
  const tail = tailOf(s)
  if (tail) fin([tail.root], tail.edge, tail.root, 14)
  for (const f of s.up) {
    const { base, edge } = finOf(s.back, f, 1, 0.5)
    fin(base, edge, null, 13)
  }
  for (const f of s.down) {
    const { base, edge } = finOf(s.under, f, -1, 0.5)
    fin(base, edge)
  }
  if (s.pelvic) {
    const x = s.id === 'duk' || s.id === 'sawai' || s.id === 'kod' ? 0.5 : 0.36,
      y = s.under(x) + 0.008
    fin([[x, y], [x + 0.05, y]], [[x + s.pelvic * 0.35, y - s.pelvic * 0.55], [x + s.pelvic * 0.8, y - s.pelvic * 0.6], [x + s.pelvic * 0.62, y - s.pelvic * 0.12]], null, 5)
  }
  if (s.thread) {
    g.strokeStyle = cssOf(s.rim)
    g.lineWidth = max(1.4, L * 0.007)
    line([[0.3, s.under(0.3)], [0.42, s.under(0.3) - 0.06], [0.3 + s.thread * 0.72, s.under(0.5) - 0.1]])
    g.stroke()
  }
  // the body, dot by dot: a rounded thing in the sun
  const x1 = Math.ceil(x0 + L * 1.002),
    from = Math.floor(x0),
    img = g.createImageData(x1 - from + 1, h),
    size = s.scale,
    light = [-0.3, 0.78, 0.55],
    shine = s.shine || 1
  for (let i = 0; i < img.width; i++) {
    const x = (from + i + 0.5 - x0) / L
    if (x < -0.004 || x > 1.004) continue
    const top = s.back(x),
      low = s.under(x),
      mid = (top + low) / 2,
      half = max(0.0012, (top - low) / 2),
      nose = min(1, x / 0.05),
      up = (s.back(x + 0.01) - s.back(x - 0.01)) / 0.02,
      lift = bow(x)
    for (let j = 0; j < h; j++) {
      const y = (y0 - j - 0.5) / L - lift,
        v = (y - mid) / half,
        cover = min(1, (1 - Math.abs(v)) * half * L + 0.5)
      if (cover <= 0) continue
      const q = clamp(v, -1, 1),
        c = skinAt(s, x, q)
      let nz = Math.sqrt(max(0.02, 1 - q * q)),
        ny = q,
        nx = -up * 0.4 * q - (1 - nose) * 0.6,
        tone = 1
      if (size && x > s.gill - 0.02 * q * q && x < 0.985) {
        // scales: round ones, each covers the next behind it
        const fade = min(1, (x - s.gill) / 0.05 + 0.4) * min(1, (0.985 - x) / 0.04 + 0.3),
          a = x / size,
          b = y / (size * 0.56),
          r0 = Math.round(b)
        let best = Infinity,
          px = 0,
          py = 0,
          row = 0
        for (let r = r0 - 1; r <= r0 + 1; r++) {
          const off = r & 1 ? 0.5 : 0,
            dy = (b - r) * 0.56
          for (let cx = Math.floor(a - off - 0.75) + off + 0.5; cx < a + 0.75; cx++) {
            const dx = a - cx
            if (cx < best && dx * dx + dy * dy < 0.41) [best, px, py, row] = [cx, dx, dy, r]
          }
        }
        const rim = to01((hypot(px, py) - 0.5) / 0.14)
        tone *= 1 - 0.34 * rim * fade
        nx += px * 0.42 * fade
        ny += (py * 0.5 + 0.05) * fade
        tone *= 1 + 0.06 * motley(best * 1.7, row * 2.3) * fade
      } else if (!size) tone *= 1 + 0.05 * motley(x * 60, y * 90)
      const l = hypot(nx, ny, nz)
      nx /= l
      ny /= l
      nz /= l
      const lit = max(0, nx * light[0] + ny * light[1] + nz * light[2]),
        hx = light[0],
        hy = light[1],
        hz = light[2] + 1,
        hl = hypot(hx, hy, hz),
        glint = max(0, (nx * hx + ny * hy + nz * hz) / hl) ** (size ? 22 : 34) * (size ? 0.3 : 0.4) * shine
      // the edge of the gill cover
      const e = s.gill ? x - s.gill - 0.028 * (1 - q * q) + 0.012 : 9,
        cut = Math.abs(e) < 0.02 && Math.abs(q) < 0.8 ? (e < 0 ? 1.06 : 1 - 0.42 * to01(1 - e / 0.014)) : 1,
        k = (0.54 + 0.6 * lit) * tone * cut,
        o = (j * img.width + i) * 4
      for (let n = 0; n < 3; n++) img.data[o + n] = clamp(c[n] * k + 255 * glint, 0, 255)
      img.data[o + 3] = 255 * cover
    }
  }
  const layer = document.createElement('canvas')
  layer.width = img.width
  layer.height = h
  layer.getContext('2d').putImageData(img, 0, 0)
  g.drawImage(layer, from, 0)
  // the mouth, the eye, the breast fin and the whiskers
  g.strokeStyle = 'rgba(25,18,12,0.65)'
  g.lineWidth = max(1.2, L * 0.006)
  const my = (s.back(0) + s.under(0)) / 2
  line([[0.002, my - 0.004], [0.028, my - 0.012], [s.id === 'chon' ? 0.085 : 0.045, my - (s.id === 'chon' ? 0.012 : 0.026)]])
  g.stroke()
  if (s.side) {
    const x = s.gill + 0.035,
      y = mix(s.under(x), s.back(x), 0.3)
    fin([[x, y + 0.012], [x, y - 0.014]], [[x + s.side * 0.6, y + s.side * 0.12], [x + s.side, y - s.side * 0.16], [x + s.side * 0.75, y - s.side * 0.42], [x + s.side * 0.3, y - s.side * 0.34]], [x, y], 8)
  }
  const [ex, ey, er, iris] = s.eye,
    [px, py] = P([ex, ey]),
    r = er * L,
    disk = (x, y, q, c) => {
      g.beginPath()
      g.arc(x, y, q, 0, 7)
      g.fillStyle = c
      g.fill()
    }
  disk(px, py, r * 1.18, 'rgba(20,18,14,0.55)')
  disk(px, py, r, cssOf(iris))
  disk(px, py, r * 0.56, '#0c0b0a')
  disk(px - r * 0.24, py - r * 0.26, r * 0.2, '#ffffffe0')
  for (const [x, y, dx, dy] of s.whisk || []) {
    const [ax, ay] = P([x, y]),
      [bx, by] = P([x + dx, y + dy]),
      [mx, my_] = P([x + dx * 0.65, y + dy * 0.25])
    g.strokeStyle = cssOf(s.ink[0], 0.95)
    g.lineWidth = max(1.3, L * 0.0055)
    g.beginPath()
    g.moveTo(ax, ay)
    g.quadraticCurveTo(mx, my_, bx, by)
    g.stroke()
  }
}
// a river prawn: long blue claws, a saw on its nose, rings, and a fan
function paintPrawn(g, s, w, h) {
  const U = w / 640,
    X = (x) => x * U,
    Y = (y) => h / 2 + (y - 150) * U,
    stroke = (pts, wide, c) => {
      g.beginPath()
      pts.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](X(x), Y(y)))
      g.strokeStyle = c
      g.lineWidth = wide * U
      g.stroke()
    },
    blob = (x, y, rx, ry, a, hi, lo) => {
      g.save()
      g.translate(X(x), Y(y))
      g.rotate(a)
      const p = g.createLinearGradient(0, -ry * U, 0, ry * U)
      p.addColorStop(0, lo)
      p.addColorStop(0.32, hi)
      p.addColorStop(1, lo)
      g.fillStyle = p
      g.beginPath()
      g.ellipse(0, 0, rx * U, ry * U, 0, 0, 7)
      g.fill()
      g.strokeStyle = '#182c3c88'
      g.lineWidth = 1.4 * U
      g.stroke()
      g.restore()
    }
  g.lineCap = g.lineJoin = 'round'
  // feelers and legs
  for (const [a, b] of [[[190, 122], [60, 40]], [[188, 128], [20, 96]]]) {
    g.beginPath()
    g.moveTo(X(a[0]), Y(a[1]))
    g.quadraticCurveTo(X((a[0] + b[0]) / 2 - 10), Y(b[1] - 26), X(b[0]), Y(b[1]))
    g.strokeStyle = '#a85a34'
    g.lineWidth = 2 * U
    g.stroke()
  }
  for (let i = 0; i < 4; i++) stroke([[262 + i * 20, 176], [240 + i * 24, 214], [226 + i * 28, 246]], 4.4, i % 2 ? '#5f8297' : '#6d90a2')
  for (let i = 0; i < 5; i++) stroke([[372 + i * 30, 178 + i * 2], [362 + i * 30, 204 + i * 2]], 8, '#4f7288')
  // the claws
  for (const [dy, c0, c1] of [[0, '#3c74a8', '#1f4468'], [34, '#4b86ba', '#27527a']]) {
    stroke([[236, 168 + dy * 0.2], [176, 186 + dy], [112, 172 + dy]], 11, c1)
    stroke([[236, 167 + dy * 0.2], [176, 185 + dy], [112, 171 + dy]], 6, c0)
    stroke([[112, 171 + dy], [70, 160 + dy], [30, 164 + dy]], 12, c1)
    stroke([[112, 170 + dy], [70, 159 + dy], [30, 163 + dy]], 7, c0)
    stroke([[72, 164 + dy], [44, 176 + dy], [26, 170 + dy]], 6, c1)
    for (const [x, y] of [[176, 186], [112, 172]]) blob(x, y + dy, 7.5, 7.5, 0, '#e09a5a', '#b7662f')
  }
  // the fan, the rings of the tail, the back
  for (const a of [-0.55, -0.2, 0.16, 0.52]) blob(560 + 34 * cos(a), 176 + 34 * sin(a) * 1.5, 36, 11, a * 0.8, '#6f9ab8', '#2f5876')
  for (let i = 5; i >= 0; i--) blob(384 + i * 31, 150 + i * i * 0.9, 31 - i * 1.6, 34 - i * 3.6, 0.05 * i, i % 2 ? '#9db5bb' : '#8fabb5', '#3a6079')
  blob(292, 146, 92, 41, -0.02, '#a3bbc0', '#355c78')
  g.fillStyle = '#3f6a86'
  g.beginPath()
  g.moveTo(X(226), Y(118))
  g.quadraticCurveTo(X(180), Y(112), X(134), Y(88))
  g.quadraticCurveTo(X(176), Y(124), X(206), Y(138))
  g.fill()
  for (let i = 0; i < 6; i++) stroke([[206 - i * 11, 115 - i * 3.4], [200 - i * 11, 107 - i * 3.8]], 2.4, '#24465e')
  blob(204, 128, 8.5, 8.5, 0, '#4a4a4c', '#0c0c0e')
  stroke([[330, 112], [352, 146], [338, 182]], 2, '#24465e90')
}
function paintJunk(g, s, w, h) {
  const U = w / 640
  g.save()
  g.translate(w / 2, h / 2)
  g.scale(U, U)
  g.lineJoin = g.lineCap = 'round'
  if (s.id === 'shoe') {
    g.rotate(-0.22)
    const sole = (dy, c) => {
      g.beginPath()
      g.moveTo(-200, dy)
      g.bezierCurveTo(-206, dy - 74, -60, dy - 46, 20, dy - 56)
      g.bezierCurveTo(120, dy - 82, 214, dy - 66, 212, dy + 4)
      g.bezierCurveTo(208, dy + 66, 120, dy + 76, 20, dy + 48)
      g.bezierCurveTo(-60, dy + 38, -200, dy + 72, -200, dy)
      g.fillStyle = c
      g.fill()
    }
    sole(16, '#1f4f8c')
    sole(6, '#f1efe6')
    sole(0, '#dfe3e2')
    g.fillStyle = '#5d6b3f66'
    for (const [x, y, r] of [[-130, 10, 26], [60, 30, 34], [150, -20, 20]]) {
      g.beginPath()
      g.ellipse(x, y, r * 1.5, r, 0.3, 0, 7)
      g.fill()
    }
    g.strokeStyle = '#1b4a86'
    g.lineWidth = 19
    g.beginPath()
    g.moveTo(-30, -48)
    g.quadraticCurveTo(80, -46, 118, 0)
    g.quadraticCurveTo(70, 46, -34, 40)
    g.stroke()
    g.strokeStyle = '#3f7ac2'
    g.lineWidth = 9
    g.stroke()
  } else {
    g.rotate(-0.3)
    const p = g.createLinearGradient(0, -56, 0, 56)
    p.addColorStop(0, '#cfe3e6d0')
    p.addColorStop(0.3, '#f5fbfbe0')
    p.addColorStop(1, '#8fb2b8d0')
    g.fillStyle = p
    g.strokeStyle = '#4f7078'
    g.lineWidth = 3
    g.beginPath()
    g.moveTo(-190, -50)
    g.lineTo(80, -52)
    g.quadraticCurveTo(140, -50, 156, -20)
    g.lineTo(190, -18)
    g.lineTo(190, 18)
    g.lineTo(156, 20)
    g.quadraticCurveTo(140, 50, 80, 52)
    g.lineTo(-190, 50)
    g.quadraticCurveTo(-204, 0, -190, -50)
    g.fill()
    g.stroke()
    g.fillStyle = '#2b7fc4'
    g.fillRect(188, -23, 30, 46)
    g.fillStyle = '#e9573e'
    g.fillRect(-110, -51, 120, 102)
    g.fillStyle = '#ffffffc0'
    g.fillRect(-110, -14, 120, 26)
    g.strokeStyle = '#4f707866'
    for (const x of [-160, -135, 40, 66]) {
      g.beginPath()
      g.moveTo(x, -50)
      g.quadraticCurveTo(x + 9, 0, x, 50)
      g.stroke()
    }
  }
  g.restore()
}
// ---- its body, to hang on the line: x from the snout to the tail, y to the back, one body length long ----
function fishBody(s) {
  const pos = [],
    col = [],
    idx = [],
    ink = new T.Color(),
    vertex = (x, y, z, c) => {
      pos.push(x, y, z)
      ink.setRGB(c[0] / 255, c[1] / 255, c[2] / 255, T.SRGBColorSpace)
      col.push(ink.r, ink.g, ink.b)
      return pos.length / 3 - 1
    },
    flat = (pts, from, c, rim) => {
      const o = vertex(from[0], from[1], from[2] || 0, c),
        v = pts.map((p) => vertex(p[0], p[1], p[2] || 0, rim))
      for (let i = 0; i < v.length - 1; i++) idx.push(o, v[i], v[i + 1])
    },
    bar = (a, b, r, c) => {
      const dx = b[0] - a[0],
        dy = b[1] - a[1],
        l = hypot(dx, dy) || 1,
        q = [[(-dy / l) * r, (dx / l) * r, 0], [(dy / l) * r * 0.5, (-dx / l) * r * 0.5, r], [(dy / l) * r * 0.5, (-dx / l) * r * 0.5, -r]],
        v = [a, b].flatMap((p) => q.map((n) => vertex(p[0] + n[0], p[1] + n[1], (p[2] || 0) + n[2], c)))
      for (let i = 0; i < 3; i++) {
        const j = (i + 1) % 3
        idx.push(v[i], v[j], v[3 + j], v[i], v[3 + j], v[3 + i])
      }
    }
  if (s.junk) {
    if (s.id === 'shoe') {
      const edge = (y) => Array.from({ length: 17 }, (_, i) => [0.5 - 0.5 * cos((i / 16) * 2 * PI), y, 0.19 * sin((i / 16) * 2 * PI) * (1 - 0.25 * cos((i / 16) * 2 * PI))])
      flat(edge(0.03), [0.5, 0.03, 0], rgbOf(0xdfe3e2), rgbOf(0xdfe3e2))
      flat(edge(-0.03), [0.5, -0.03, 0], rgbOf(0x1f4f8c), rgbOf(0x1f4f8c))
      for (const z of [0.12, -0.12]) bar([0.26, 0.05, 0], [0.62, 0.09, z], 0.018, rgbOf(0x2b62a8))
    } else {
      const ringAt = (x, r, c) => Array.from({ length: 9 }, (_, i) => vertex(x, r * cos((i / 9) * 2 * PI), r * sin((i / 9) * 2 * PI), c)),
        rings = [[0, 0.055, 0x2b7fc4], [0.1, 0.055, 0x2b7fc4], [0.11, 0.045, 0xdfeeee], [0.24, 0.13, 0xdfeeee], [0.42, 0.14, 0xdfeeee], [0.43, 0.142, 0xe9573e], [0.72, 0.142, 0xe9573e], [0.73, 0.14, 0xdfeeee], [1, 0.13, 0xdfeeee]].map(([x, r, c]) => ringAt(x, r, rgbOf(c)))
      for (let i = 0; i < rings.length - 1; i++)
        for (let k = 0; k < 9; k++) {
          const l = (k + 1) % 9
          idx.push(rings[i][k], rings[i][l], rings[i + 1][l], rings[i][k], rings[i + 1][l], rings[i + 1][k])
        }
    }
  } else {
    const N = s.eel ? 30 : 16,
      M = 10
    for (let i = 0; i <= N; i++) {
      const x = i / N < 0.3 ? (i / N) ** 1.25 * 1.35 : i / N,
        top = s.back(x),
        low = s.under(x),
        half = max(0.002, (top - low) / 2)
      for (let k = 0; k < M; k++) {
        const a = (k / M) * 2 * PI,
          thick = min(half * 1.05, s.wide * 0.5 * Math.sqrt(half / max(0.01, (s.back(0.35) - s.under(0.35)) / 2)))
        vertex(x, (top + low) / 2 + half * cos(a), thick * sin(a), skinAt(s, x, cos(a)))
      }
    }
    for (let i = 0; i < N; i++)
      for (let k = 0; k < M; k++) {
        const l = (k + 1) % M,
          a = i * M
        idx.push(a + k, a + l, a + M + l, a + k, a + M + l, a + M + k)
      }
    const fin = rgbOf(s.fin),
      rim = rgbOf(s.rim),
      strip = ({ base, edge }) => {
        const b = base.map((p) => vertex(p[0], p[1], 0, fin)),
          e = edge.map((p) => vertex(p[0], p[1], 0, rim))
        for (let i = 0; i < b.length - 1; i++) idx.push(b[i], b[i + 1], e[i + 1], b[i], e[i + 1], e[i])
      },
      tail = tailOf(s)
    if (tail) flat(tail.edge, tail.root, fin, rim)
    for (const f of s.up) strip(finOf(s.back, f, 1, 0.5))
    for (const f of s.down) strip(finOf(s.under, f, -1, 0.5))
    for (const d of [1, -1]) {
      if (s.side) {
        const x = s.gill + 0.035,
          y = mix(s.under(x), s.back(x), 0.3),
          z = d * s.wide * 0.5
        flat([[x + s.side * 0.6, y + s.side * 0.12, z * 1.7], [x + s.side, y - s.side * 0.16, z * 2], [x + s.side * 0.75, y - s.side * 0.42, z * 1.8], [x + s.side * 0.3, y - s.side * 0.34, z * 1.4]], [x, y, z * 0.85], fin, rim)
      }
      if (s.eye) {
        const [x, y, r] = s.eye,
          half = (s.back(x) - s.under(x)) / 2,
          z = d * min(half * 1.05, s.wide * 0.5 * Math.sqrt(half / max(0.01, (s.back(0.35) - s.under(0.35)) / 2))) * Math.sqrt(max(0.1, 1 - ((y - (s.back(x) + s.under(x)) / 2) / half) ** 2))
        flat(Array.from({ length: 7 }, (_, i) => [x + r * 1.1 * cos((i / 6) * 2 * PI), y + r * 1.1 * sin((i / 6) * 2 * PI), z * 1.06]), [x, y, z * 1.12], [12, 11, 10], rgbOf(s.eye[3]))
      }
    }
    for (const [x, y, dx, dy] of s.whisk || []) bar([x, y, 0], [x + dx, y + dy, 0], s.prawn ? 0.014 : 0.004, s.prawn ? rgbOf(0x2f62a0) : rgbOf(s.ink[0]))
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3).setUsage(T.DynamicDrawUsage))
  geo.setAttribute('color', new T.Float32BufferAttribute(col, 3))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  return { geo, rest: Float32Array.from(pos) }
}
// it beats with its tail: how far (bend), at what moment of the beat (t)
function wag({ geo, rest }, bend, t, eel) {
  const { array } = geo.attributes.position
  for (let i = 0; i < rest.length; i += 3) {
    const x = rest[i],
      w = eel ? 0.16 * bend * sin(t - x * 9) * min(1, x * 3) : bend * (0.3 * x * x * sin(t - x * 1.7) - 0.05 * (1 - min(1, x * 3)) * sin(t))
    array[i] = x * (1 - 0.12 * Math.abs(bend) * x)
    array[i + 1] = rest[i + 1]
    array[i + 2] = rest[i + 2] + w
  }
  geo.attributes.position.needsUpdate = true
  geo.computeVertexNormals()
}
