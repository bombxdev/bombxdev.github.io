// ---- the people ----
// You stand next to them, so they are real human shapes: one man and one woman, made out of open data (MakeHuman, CC0),
// with everything they may wear; what somebody has not got on is left out by the graphics card. Each comes in four
// versions, from close by to far off. They move as real people moved in front of cameras (Open Motion Project, ACCAD,
// The Ohio State University, CC BY 3.0), cut into walking, running, talking, punches, kicks and so on.
// src/tools/people makes the data: people.bin, people.json, people.webp.
// A posture is 27 turns, one for each bone, and the place of the hips, all relative to standing upright with the arms
// hanging down (x: ahead, y: up, z: to the right, in metres). The card reads postures out of a picture with one line for
// each: `fixed` holds those that never change (every moment of the movements everybody shares), `live` the few people
// who are moved one by one: you, whoever you fight, whoever falls (acts.js).
const MAN = 0.384 * PS // a metre of a person, on the board
const folk = (() => {
  const M = PEOPLE.about,
    raw = (() => {
      const s = atob(PEOPLE.data),
        a = new Uint8Array(s.length)
      for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i)
      return a.buffer
    })()
  PEOPLE.data = ''
  const N = M.bones.length,
    PAR = M.par,
    bone = Object.fromEntries(M.bones.map((b, i) => [b, i])),
    WIDE = N * 2, // a line of the picture: two fields for each bone
    LINE = WIDE * 4,
    bodies = M.sex.map((s) => ({ p: Float32Array.from(s.p), z: Float32Array.from(s.z), o: Float32Array.from(s.o), hip: s.hip }))
  // ---- turns (x, y, z, w), many of them in one list
  const mul = (r, o, a, i, b, j) => {
      const ax = a[i], ay = a[i + 1], az = a[i + 2], aw = a[i + 3], bx = b[j], by = b[j + 1], bz = b[j + 2], bw = b[j + 3]
      r[o] = aw * bx + ax * bw + ay * bz - az * by
      r[o + 1] = aw * by - ax * bz + ay * bw + az * bx
      r[o + 2] = aw * bz + ax * by - ay * bx + az * bw
      r[o + 3] = aw * bw - ax * bx - ay * by - az * bz
    },
    turnBy = (r, o, q, i, x, y, z) => {
      const a = q[i], b = q[i + 1], c = q[i + 2], w = q[i + 3], tx = 2 * (b * z - c * y), ty = 2 * (c * x - a * z), tz = 2 * (a * y - b * x)
      r[o] = x + w * tx + b * tz - c * ty
      r[o + 1] = y + w * ty + c * tx - a * tz
      r[o + 2] = z + w * tz + a * ty - b * tx
    },
    // between two turns (f: 0 … 1), the short way
    between2 = (r, o, a, i, b, j, f) => {
      const g = 1 - f, s = a[i] * b[j] + a[i + 1] * b[j + 1] + a[i + 2] * b[j + 2] + a[i + 3] * b[j + 3] < 0 ? -f : f
      const x = a[i] * g + b[j] * s, y = a[i + 1] * g + b[j + 1] * s, z = a[i + 2] * g + b[j + 2] * s, w = a[i + 3] * g + b[j + 3] * s, l = 1 / (Math.sqrt(x * x + y * y + z * z + w * w) || 1)
      r[o] = x * l
      r[o + 1] = y * l
      r[o + 2] = z * l
      r[o + 3] = w * l
    }
  const posture = () => {
    const q = new Float32Array(N * 4)
    for (let i = 3; i < q.length; i += 4) q[i] = 1
    return { q, r: new Float32Array(3) }
  }
  // sets a bone: swung forward (z), lifted out to its own side (x), turned about its length (y), in this order from the
  // inside out; for bones of the left side `out` and `twist` are mirrored
  const E = new Float32Array(12)
  const euler = (o, z, x, y) => {
    E.set([sin(x / 2), 0, 0, cos(x / 2), 0, 0, sin(z / 2), cos(z / 2), 0, sin(y / 2), 0, cos(y / 2)])
    return o
  }
  const TT = new Float32Array(4)
  function put(pose, b, swing = 0, out = 0, twist = 0) {
    const i = bone[b],
      left = b.endsWith('L')
    euler(0, swing, left ? out : -out, left ? -twist : twist)
    mul(TT, 0, E, 0, E, 4)
    mul(pose.q, i * 4, TT, 0, E, 8)
  }
  // the fingers: 0 stretched, 0.25 at ease, 1 a fist
  const HANDS = ['R', 'L'].map((s) => [bone['fing' + s], bone['tips' + s], bone['thumb' + s], s === 'R' ? 1 : -1])
  function grip(pose, right, left = right) {
    HANDS.forEach(([a, b, c, e], h) => {
      const k = h ? left : right
      for (const [i, deg] of [[a, 80], [b, 95 + 45 * k]]) {
        const w = (deg * k * e * PI) / 360
        pose.q.set([sin(w), 0, 0, cos(w)], i * 4)
      }
      // (the thumb comes across the fingers once they are closed)
      const f = max(0, (k - 0.3) / 0.7), x = (0.35 * k * (1 - f) + 0.1 * f) * e, y = 0.8 * f * e, z = -1.12 * f, l = hypot(x, y, z) || 1, w = sin(l / 2) / l
      pose.q.set([x * w, y * w, z * w, cos(l / 2)], c * 4)
    })
  }

  // ---- the movements
  const clips = {}
  {
    const list = new Int16Array(raw, M.where[M.clipsAt], M.frames * (3 + M.joints.length * 3)),
      wide = 3 + M.joints.length * 3,
      pose = posture()
    for (const [name, c] of Object.entries(M.clips)) {
      const q = new Float32Array(c.n * N * 4),
        r = new Float32Array(c.n * 3)
      grip(pose, c.grip)
      for (let f = 0; f < c.n; f++) {
        const at = (c.at + f) * wide
        for (let k = 0; k < 3; k++) r[f * 3 + k] = list[at + k] / 8000
        M.joints.forEach((b, j) => {
          const x = list[at + 3 + j * 3] / 32767, y = list[at + 4 + j * 3] / 32767, z = list[at + 5 + j * 3] / 32767
          pose.q.set([x, y, z, Math.sqrt(max(0, 1 - x * x - y * y - z * z))], b * 4)
        })
        q.set(pose.q, f * N * 4)
      }
      clips[name] = { ...c, name, q, r, long: c.n / c.fps }
    }
  }
  // a movement of our own: n postures, written one after the other by draw(pose, 0 … 1)
  function own(name, n, sex, draw, o = {}) {
    const q = new Float32Array(n * N * 4),
      r = new Float32Array(n * 3)
    for (let f = 0; f < n; f++) {
      const p = posture()
      grip(p, 0.25)
      p.r.set([0, bodies[sex].hip, 0])
      draw(p, f / (o.loop ? n : max(1, n - 1)), sex)
      q.set(p.q, f * N * 4)
      r.set(p.r, f * 3)
    }
    return (clips[name] = { name, n, sex, fps: o.fps || 30, q, r, long: n / (o.fps || 30), ...o })
  }
  // the same movement with left and right exchanged
  const OTHER = M.bones.map((b) => bone[b.replace(/[RL]$/, (e) => (e === 'R' ? 'L' : 'R'))]),
    across = (b) => b && M.bones[OTHER[bone[b]]]
  function mirror(name) {
    const as = name + '<'
    if (clips[as]) return clips[as]
    const c = clips[name],
      q = new Float32Array(c.q.length),
      r = c.r.map((v, i) => (i % 3 === 2 ? -v : v))
    for (let f = 0; f < c.n; f++)
      for (let i = 0; i < N; i++) {
        const o = (f * N + i) * 4, k = (f * N + OTHER[i]) * 4
        q[o] = -c.q[k]
        q[o + 1] = -c.q[k + 1]
        q[o + 2] = c.q[k + 2]
        q[o + 3] = c.q[k + 3]
      }
    return (clips[as] = { ...c, name: as, q, r, limb: across(c.limb), reach: c.reach && [c.reach[0], c.reach[1], -c.reach[2]], down: c.down && [c.down[2], c.down[3], c.down[0], c.down[1]] })
  }
  // and turned to the left by a, about the place where it began
  function turnClip(c, a) {
    const t = [0, sin(a / 2), 0, cos(a / 2)]
    for (let f = 0; f < c.n; f++) {
      const o = f * N * 4, x = c.r[f * 3], z = c.r[f * 3 + 2]
      mul(TT, 0, t, 0, c.q, o)
      c.q.set(TT, o)
      c.r[f * 3] = x * cos(a) + z * sin(a)
      c.r[f * 3 + 2] = z * cos(a) - x * sin(a)
    }
  }
  // (getting up: he lies with his head ahead, and stands looking there)
  turnClip(clips.rise, 1.39)
  // the posture of a movement at a moment (counted in its pictures, 0 … n), for this body
  function sample(c, t, out, sex) {
    let a = Math.floor(t),
      f = t - a,
      b = a + 1
    if (c.loop) {
      a = ((a % c.n) + c.n) % c.n
      b = (a + 1) % c.n
    } else {
      if (a < 0) a = f = 0
      if (a >= c.n - 1) (a = c.n - 1), (f = 0)
      b = min(a + 1, c.n - 1)
    }
    const { q, r } = out,
      i0 = a * N * 4,
      j0 = b * N * 4,
      k = bodies[sex].hip / bodies[c.sex].hip
    if (f < 1e-4) for (let i = 0; i < N * 4; i++) q[i] = c.q[i0 + i]
    else for (let i = 0; i < N * 4; i += 4) between2(q, i, c.q, i0 + i, c.q, j0 + i, f)
    for (let i = 0; i < 3; i++) r[i] = (c.r[a * 3 + i] * (1 - f) + c.r[b * 3 + i] * f) * k
    return out
  }
  function blend(a, b, f, out) {
    for (let i = 0; i < N * 4; i += 4) between2(out.q, i, a.q, i, b.q, i, f)
    for (let i = 0; i < 3; i++) out.r[i] = a.r[i] * (1 - f) + b.r[i] * f
    return out
  }

  // ---- from the turns of the joints to where the bones are: G how each lies, P where its joint is
  const G = new Float32Array(N * 4),
    P = new Float32Array(N * 3)
  let now = null // the posture and the body G and P belong to
  let nowBody = bodies[0]
  const KIDS = M.bones.map((_, i) => PAR.flatMap((p, j) => (p === i ? [j] : [])))
  function joint(i) {
    const p = PAR[i],
      { o } = nowBody
    if (p < 0) {
      G.set(now.q.subarray(0, 4), 0)
      P.set(now.r, 0)
      return
    }
    mul(G, i * 4, G, p * 4, now.q, i * 4)
    turnBy(P, i * 3, G, p * 4, o[i * 3], o[i * 3 + 1], o[i * 3 + 2])
    for (let k = 0; k < 3; k++) P[i * 3 + k] += P[p * 3 + k]
  }
  function lay(pose, sex) {
    now = pose
    nowBody = bodies[sex]
    for (let i = 0; i < N; i++) joint(i)
  }
  const below = (i) => {
    for (const j of KIDS[i]) {
      joint(j)
      below(j)
    }
  }
  // an arm or a leg is stretched towards a place: wrist or ankle goes to (x, y, z), elbow or knee stays in the plane it is
  // in, or turns towards `pole` (a direction). hand or foot: 'as' it lies now, or along with the bone above
  const V = new Float32Array(24)
  function reach(name, x, y, z, pole, along = name.startsWith('arm')) {
    const u = bone[name],
      m = u + 1,
      e = u + 2,
      leg = name.startsWith('thigh'),
      { o } = nowBody,
      a = hypot(o[m * 3], o[m * 3 + 1], o[m * 3 + 2]),
      b = hypot(o[e * 3], o[e * 3 + 1], o[e * 3 + 2]),
      sx = P[u * 3], sy = P[u * 3 + 1], sz = P[u * 3 + 2]
    let nx = x - sx, ny = y - sy, nz = z - sz
    const far = hypot(nx, ny, nz) || 1e-6,
      l = clamp(far, Math.abs(a - b) * 1.02 + 0.01, (a + b) * 0.9985)
    nx /= far
    ny /= far
    nz /= far
    // which way the joint between points
    let fx, fy, fz
    if (pole) [fx, fy, fz] = pole
    else (fx = P[m * 3] - sx), (fy = P[m * 3 + 1] - sy), (fz = P[m * 3 + 2] - sz)
    if (leg && !pole) {
      // where the knee is from the line between hip and foot as it is now. (A leg that is all but straight does not say which
      // way it bends: to the front of the thigh, never the other way.) And that line turns to where the foot is to go
      let ox = P[e * 3] - sx, oy = P[e * 3 + 1] - sy, oz = P[e * 3 + 2] - sz
      const l0 = hypot(ox, oy, oz) || 1e-6
      ox /= l0
      oy /= l0
      oz /= l0
      let d = fx * ox + fy * oy + fz * oz
      fx -= ox * d
      fy -= oy * d
      fz -= oz * d
      const w = hypot(fx, fy, fz)
      if (w < 0.1) {
        turnBy(V, 0, G, u * 4, (0.1 - w) * 1.5, 0, 0)
        d = V[0] * ox + V[1] * oy + V[2] * oz
        fx += V[0] - ox * d
        fy += V[1] - oy * d
        fz += V[2] - oz * d
      }
      d = (fx * nx + fy * ny + fz * nz) / max(0.1, 1 + ox * nx + oy * ny + oz * nz)
      fx -= (ox + nx) * d
      fy -= (oy + ny) * d
      fz -= (oz + nz) * d
    }
    let d = fx * nx + fy * ny + fz * nz
    fx -= nx * d
    fy -= ny * d
    fz -= nz * d
    let w = hypot(fx, fy, fz)
    if (w < 1e-4) {
      turnBy(V, 0, G, (leg ? 0 : PAR[u]) * 4, leg ? 1 : -1, leg ? 0 : -0.6, 0)
      d = V[0] * nx + V[1] * ny + V[2] * nz
      fx = V[0] - nx * d
      fy = V[1] - ny * d
      fz = V[2] - nz * d
      w = hypot(fx, fy, fz) || 1
    }
    fx /= w
    fy /= w
    fz /= w
    const c = clamp((a * a + l * l - b * b) / (2 * a * l), -1, 1),
      s = Math.sqrt(1 - c * c),
      kx = nx * a * c + fx * a * s, ky = ny * a * c + fy * a * s, kz = nz * a * c + fz * a * s,
      // the axis the joint turns about
      q = leg ? 1 : -1,
      hx = (ny * fz - nz * fy) * q, hy = (nz * fx - nx * fz) * q, hz = (nx * fy - ny * fx) * q
    if (along) {
      // (how the hand lies on the forearm)
      TT.set([-G[m * 4], -G[m * 4 + 1], -G[m * 4 + 2], G[m * 4 + 3]])
      mul(V, 4, TT, 0, G, e * 4)
    }
    facing(G, u * 4, kx / a, ky / a, kz / a, hx, hy, hz)
    facing(G, m * 4, (nx * l - kx) / b, (ny * l - ky) / b, (nz * l - kz) / b, hx, hy, hz)
    if (along) mul(G, e * 4, G, m * 4, V, 4)
    P[m * 3] = sx + kx
    P[m * 3 + 1] = sy + ky
    P[m * 3 + 2] = sz + kz
    P[e * 3] = sx + nx * l
    P[e * 3 + 1] = sy + ny * l
    P[e * 3 + 2] = sz + nz * l
    below(e)
    return far - l
  }
  // the turn that lays a bone (which hangs down when at rest) along u, with its z axis along h
  function facing(r, o, ux, uy, uz, hx, hy, hz) {
    const yx = -ux, yy = -uy, yz = -uz, xx = yy * hz - yz * hy, xy = yz * hx - yx * hz, xz = yx * hy - yy * hx, t = xx + yy + hz
    let x, y, z, w
    if (t > 0) {
      const s = 0.5 / Math.sqrt(t + 1)
      w = 0.25 / s
      x = (yz - hy) * s
      y = (hx - xz) * s
      z = (xy - yx) * s
    } else if (xx > yy && xx > hz) {
      const s = 2 * Math.sqrt(max(1e-9, 1 + xx - yy - hz))
      w = (yz - hy) / s
      x = 0.25 * s
      y = (yx + xy) / s
      z = (hx + xz) / s
    } else if (yy > hz) {
      const s = 2 * Math.sqrt(max(1e-9, 1 + yy - xx - hz))
      w = (hx - xz) / s
      x = (yx + xy) / s
      y = 0.25 * s
      z = (hy + yz) / s
    } else {
      const s = 2 * Math.sqrt(max(1e-9, 1 + hz - xx - yy))
      w = (xy - yx) / s
      x = (hx + xz) / s
      y = (hy + yz) / s
      z = 0.25 * s
    }
    const l = 1 / (hypot(x, y, z, w) || 1)
    r[o] = x * l
    r[o + 1] = y * l
    r[o + 2] = z * l
    r[o + 3] = w * l
  }
  // hand or foot gets a direction of its own: fingers (or, for a foot, down through the sole) along u, z axis along h
  function lie(name, u, h) {
    const i = bone[name],
      d = u[0] * h[0] + u[1] * h[1] + u[2] * h[2],
      a = h[0] - u[0] * d, b = h[1] - u[1] * d, c = h[2] - u[2] * d,
      l = hypot(a, b, c) || 1
    facing(G, i * 4, u[0], u[1], u[2], a / l, b / l, c / l)
    below(i)
  }
  // what the card needs: how each bone is turned and moved from where it was when the figure was modelled
  function write(out, at) {
    const { p, z } = nowBody
    for (let i = 0; i < N; i++) {
      const o = at + i * 8
      mul(out, o, G, i * 4, z, i * 4)
      const q = PAR[i]
      if (q >= 0) {
        const m = at + q * 8
        if (out[o] * out[m] + out[o + 1] * out[m + 1] + out[o + 2] * out[m + 2] + out[o + 3] * out[m + 3] < 0) for (let k = 0; k < 4; k++) out[o + k] = -out[o + k]
      }
      turnBy(V, 0, out, o, p[i * 3], p[i * 3 + 1], p[i * 3 + 2])
      V[8] = (P[i * 3] - V[0]) / 2
      V[9] = (P[i * 3 + 1] - V[1]) / 2
      V[10] = (P[i * 3 + 2] - V[2]) / 2
      V[11] = 0
      mul(out, o + 4, V, 8, out, o)
    }
  }
  // the turns of the joints, read back from how the bones lie now
  function keep(pose) {
    pose.r.set([P[0], P[1], P[2]])
    pose.q.set(G.subarray(0, 4), 0)
    for (let i = 1; i < N; i++) {
      const p = PAR[i] * 4
      TT.set([-G[p], -G[p + 1], -G[p + 2], G[p + 3]])
      mul(pose.q, i * 4, TT, 0, G, i * 4)
    }
    return pose
  }
  // key postures, [[when (0 ... 1), posture], ...], and a soft way through all of them
  function through(list, f, out, round) {
    const n = list.length
    let i = 0
    while (i < n - 1 && f >= list[i + 1][0]) i++
    const last = round ? n : n - 1
    if (!round && i >= last) i = last - 1
    const at = (k) => (round ? list[((k % n) + n) % n] : list[clamp(k, 0, n - 1)]),
      when = (k) => (round ? at(k)[0] + Math.floor(k / n) : at(k)[0]),
      t0 = when(i), t1 = when(i + 1), t = clamp((f - t0) / (t1 - t0 || 1), 0, 1),
      four = [at(i - 1)[1], at(i)[1], at(i + 1)[1], at(i + 2)[1]],
      a = (t1 - t0) / (t1 - when(i - 1) || 1), b = (t1 - t0) / (when(i + 2) - t0 || 1),
      t2 = t * t, t3 = t2 * t,
      h1 = 2 * t3 - 3 * t2 + 1, h2 = 3 * t2 - 2 * t3, m1 = t3 - 2 * t2 + t, m2 = t3 - t2,
      // (Hermite, the slope at a key from its neighbours)
      w = [-m1 * a, h1 - m2 * b, h2 + m1 * a, m2 * b]
    for (let k = 0; k < N * 4; k += 4) {
      const q = four[1].q
      let x = 0, y = 0, z = 0, r = 0
      for (let j = 0; j < 4; j++) {
        const p = four[j].q, s = p[k] * q[k] + p[k + 1] * q[k + 1] + p[k + 2] * q[k + 2] + p[k + 3] * q[k + 3] < 0 ? -w[j] : w[j]
        x += p[k] * s
        y += p[k + 1] * s
        z += p[k + 2] * s
        r += p[k + 3] * s
      }
      const l = 1 / (hypot(x, y, z, r) || 1)
      out.q[k] = x * l
      out.q[k + 1] = y * l
      out.q[k + 2] = z * l
      out.q[k + 3] = r * l
    }
    for (let k = 0; k < 3; k++) out.r[k] = four[0].r[k] * w[0] + four[1].r[k] * w[1] + four[2].r[k] * w[2] + four[3].r[k] * w[3]
    return out
  }
  const spot3 = (b) => {
    const i = bone[b] * 3
    return [P[i], P[i + 1], P[i + 2]]
  }

  return { M, raw, N, WIDE, mirror, LINE, PAR, bone, bodies, clips, posture, put, grip, own, sample, blend, through, lay, keep, reach, lie, write, spot3, facing, G, P, mul, turnBy, between2, joint, below }
})()
