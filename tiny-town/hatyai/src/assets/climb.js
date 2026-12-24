// ---- what you can stand on besides the ground ----
// The top of every kind of vehicle as a grid of heights, read off its detailed model: bonnet, windscreen, roof, the bed of
// a pickup. So you can jump onto a car, walk over it, stand on its roof and ride along (drive.js)
const TOPS = new Map(),
  TOP_CELL = 0.005 // about 14 cm of a vehicle
function topsOf(k) {
  if (TOPS.has(k)) return TOPS.get(k)
  const geo = k.fine?.m.geometry || k.near(),
    pos = geo.attributes.position.array,
    hub = geo.attributes.aHub.array,
    { index } = geo,
    n = index ? index.count : pos.length / 3,
    nu = Math.ceil((2 * k.long) / TOP_CELL),
    nw = Math.ceil((2 * k.wide) / TOP_CELL),
    high = new Float32Array(nu * nw),
    U = (i) => (i + 0.5 - nu / 2) * TOP_CELL, // the middle of a cell
    W_ = (j) => (j + 0.5 - nw / 2) * TOP_CELL,
    p = [0, 0, 0].map(() => [0, 0, 0])
  for (let t = 0; t < n; t += 3) {
    // (whoever rides a motorcycle is no part of it)
    if (Math.floor(hub[(index ? index.array[t] : t) * 4 + 3]) === PART.rider) continue
    for (let i = 0; i < 3; i++) for (let a = 0; a < 3; a++) p[i][a] = pos[(index ? index.array[t + i] : t + i) * 3 + a] * k.scale
    const [a, b, c] = p,
      den = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2])
    if (Math.abs(den) < 1e-12) continue
    const from = (v, m) => max(0, Math.floor(v / TOP_CELL + m / 2 - 0.5)),
      to = (v, m) => min(m - 1, Math.ceil(v / TOP_CELL + m / 2 - 0.5)),
      i1 = to(max(a[0], b[0], c[0]), nu),
      j1 = to(max(a[2], b[2], c[2]), nw)
    for (let i = from(min(a[0], b[0], c[0]), nu); i <= i1; i++)
      for (let j = from(min(a[2], b[2], c[2]), nw); j <= j1; j++) {
        const u = U(i),
          w = W_(j),
          f = ((b[2] - c[2]) * (u - c[0]) + (c[0] - b[0]) * (w - c[2])) / den,
          g = ((c[2] - a[2]) * (u - c[0]) + (a[0] - c[0]) * (w - c[2])) / den
        if (f < -1e-6 || g < -1e-6 || f + g > 1 + 1e-6) continue
        high[i * nw + j] = max(high[i * nw + j], f * a[1] + g * b[1] + (1 - f - g) * c[1])
      }
  }
  // the rounded corners, where the model does not fill its box: as high as what is next to them
  for (let again = true, k = 0; again && k < 40; k++) {
    again = false
    const was = high.slice()
    for (let i = 0; i < nu; i++)
      for (let j = 0; j < nw; j++) {
        if (was[i * nw + j] > 0.012) continue
        let top = 0
        for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) if (i + a >= 0 && i + a < nu && j + b >= 0 && j + b < nw) top = max(top, was[(i + a) * nw + j + b])
        if (top > 0.012) high[i * nw + j] = top
        else again = true
      }
  }
  // you are not as thin as a line: next to a window or the back of a cab there is no room for your feet
  const flat = high.slice()
  for (let i = 0; i < nu; i++)
    for (let j = 0; j < nw; j++) {
      let top = 0
      for (let a = max(0, i - 1); a <= min(nu - 1, i + 1); a++) for (let b = max(0, j - 1); b <= min(nw - 1, j + 1); b++) top = max(top, flat[a * nw + b])
      if (top > flat[i * nw + j] + STEP_UP) high[i * nw + j] = top
    }
  const tops = { nu, nw, high }
  TOPS.set(k, tops)
  return tops
}
// how high the top of such a vehicle is, u along it and w to its right of the middle (0: beside it)
function topAt(k, u, w) {
  const { nu, nw, high } = topsOf(k),
    i = Math.floor(u / TOP_CELL + nu / 2),
    j = Math.floor(w / TOP_CELL + nw / 2)
  return i < 0 || j < 0 || i >= nu || j >= nw ? 0 : high[i * nw + j]
}
