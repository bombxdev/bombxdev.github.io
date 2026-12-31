// ---- what is hidden in hide and seek, and the wall of the circle ----
// Things about as high as your knee, so that they can be found: measured in the metres of a person. They are made when a
// game is played for the first time, and nothing of this is there otherwise.
const treasures = (() => {
  const m4 = new T.Matrix4(),
    n3 = new T.Matrix3(),
    v = new T.Vector3(),
    q = new T.Quaternion(),
    e = new T.Euler(),
    ink = new T.Color()
  // simple shapes put together into one, each with its colour: [shape, colour, x, y, z, turned about x, y, z, scale x, y, z]
  function forge(parts) {
    const at = [],
      up = [],
      col = []
    for (const [shape, color, x = 0, y = 0, z = 0, a = 0, b = 0, c = 0, sx = 1, sy = sx, sz = sx] of parts) {
      const g = shape.index ? shape.toNonIndexed() : shape,
        { position: p, normal: n } = g.attributes
      m4.compose(new T.Vector3(x, y, z), q.setFromEuler(e.set(a, b, c)), new T.Vector3(sx, sy, sz))
      n3.getNormalMatrix(m4)
      ink.set(color)
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i).applyMatrix4(m4)
        at.push(v.x, v.y, v.z)
        v.fromBufferAttribute(n, i).applyMatrix3(n3).normalize()
        up.push(v.x, v.y, v.z)
        col.push(ink.r, ink.g, ink.b)
      }
    }
    const g = new T.BufferGeometry()
    for (const [k, list] of [['position', at], ['normal', up], ['color', col]]) g.setAttribute(k, new T.Float32BufferAttribute(list, 3))
    return g
  }
  const even = (n) => {
    // points spread evenly over a ball
    const all = []
    for (let i = 0; i < n; i++) {
      const y = 1 - (2 * (i + 0.5)) / n,
        a = i * 2.39996,
        r = Math.sqrt(1 - y * y)
      all.push([cos(a) * r, y, sin(a) * r])
    }
    return all
  }
  const SHAPES = {
    // an old key, standing on its tip
    key() {
      const gold = 0xf0b92c,
        dark = 0xc98f16,
        ring = new T.TorusGeometry(0.095, 0.028, 8, 20)
      return forge([
        [ring, gold, 0, 0.45, 0],
        [new T.TorusGeometry(0.036, 0.018, 6, 12), dark, 0, 0.6, 0],
        [new T.CylinderGeometry(0.024, 0.024, 0.32, 10), gold, 0, 0.2, 0],
        [new T.CylinderGeometry(0.038, 0.038, 0.03, 12), dark, 0, 0.335, 0],
        [new T.CylinderGeometry(0.034, 0.034, 0.022, 12), dark, 0, 0.29, 0],
        [new T.BoxGeometry(0.1, 0.032, 0.026), gold, 0.062, 0.065, 0],
        [new T.BoxGeometry(0.075, 0.032, 0.026), gold, 0.05, 0.13, 0],
        [new T.BoxGeometry(0.03, 0.05, 0.026), gold, 0.098, 0.082, 0],
      ])
    },
    // a packet of instant noodles, leaning a little (no maker's name on it)
    mama() {
      const w = 0.36,
        h = 0.46,
        nx = 10,
        ny = 12,
        side = (z) => {
          const g = new T.PlaneGeometry(w, h, nx, ny),
            p = g.attributes.position
          for (let i = 0; i < p.count; i++) {
            const u = p.getX(i) / w + 0.5,
              t = p.getY(i) / h + 0.5
            p.setZ(i, 0.055 * Math.max(0, sin(PI * clamp((t - 0.06) / 0.88, 0, 1)) * sin(PI * u)) ** 0.6)
          }
          g.computeVertexNormals()
          if (z < 0) g.rotateY(PI)
          return g
        },
        bowl = [],
        front = 0.052,
        parts = [[side(1), 0xe8441f, 0, 0.25, 0], [side(-1), 0xd8391a, 0, 0.25, 0]]
      // (what is printed on it: a yellow band, a bowl of noodles with an egg, a prawn and coriander)
      bowl.push([new T.CylinderGeometry(0.115, 0.08, 0.012, 20), 0xfff4dc, 0, 0.21, front, PI / 2])
      bowl.push([new T.CylinderGeometry(0.095, 0.095, 0.014, 20), 0xf7c64a, 0, 0.21, front + 0.004, PI / 2])
      for (let i = 0; i < 5; i++) bowl.push([new T.TorusGeometry(0.03 + 0.012 * i, 0.005, 5, 16), 0xffe08a, 0.012 * (i % 3) - 0.01, 0.21 + 0.006 * (i % 2), front + 0.012])
      bowl.push([new T.SphereGeometry(0.026, 10, 8), 0xffffff, 0.045, 0.235, front + 0.012, 0, 0, 0, 1, 1, 0.4], [new T.SphereGeometry(0.014, 8, 6), 0xff9d1f, 0.045, 0.235, front + 0.02, 0, 0, 0, 1, 1, 0.4])
      bowl.push([new T.TorusGeometry(0.026, 0.01, 6, 10, 4.2), 0xff7a4d, -0.04, 0.2, front + 0.014], [new T.SphereGeometry(0.012, 6, 5), 0x3e9b3a, -0.01, 0.255, front + 0.014], [new T.SphereGeometry(0.01, 6, 5), 0x3e9b3a, 0.02, 0.17, front + 0.014])
      bowl.push([new T.BoxGeometry(0.27, 0.058, 0.01), 0xffd23a, 0, 0.375, 0.05], [new T.BoxGeometry(0.2, 0.016, 0.012), 0xb3200f, 0, 0.375, 0.052], [new T.BoxGeometry(0.16, 0.03, 0.01), 0xffffff, 0, 0.085, 0.043])
      for (const y of [0.012, 0.488]) parts.push([new T.BoxGeometry(w, 0.03, 0.012), 0xf6f0e2, 0, y, 0])
      const g = forge([...parts, ...bowl])
      g.rotateX(-0.12)
      return g
    },
    durian() {
      const parts = [[new T.SphereGeometry(0.2, 18, 12), 0x8a9a3a, 0, 0.24, 0, 0, 0, 0, 1, 1.12, 1]],
        thorn = new T.ConeGeometry(0.036, 0.075, 5)
      even(150).forEach(([x, y, z], i) => {
        const a = Math.acos(y),
          b = atan2(x, z)
        parts.push([thorn, [0xa9b545, 0x98a63c, 0xb7b04a, 0x8f9a38][i % 4], x * 0.215, 0.24 + y * 0.24, z * 0.215, 0, 0, 0, 1])
        parts.at(-1).splice(5, 3, a * cos(b), 0, -a * sin(b))
      })
      parts.push([new T.CylinderGeometry(0.022, 0.03, 0.14, 8), 0x7a5a34, 0, 0.53, 0, 0.12, 0, 0.1], [new T.CylinderGeometry(0.034, 0.024, 0.03, 8), 0x9b7a4c, -0.008, 0.6, 0.008])
      return forge(parts)
    },
    // a treasure chest, a little open, and what shines in it
    chest() {
      const wood = 0x8a4b22,
        dark = 0x6b3717,
        brass = 0xf2b632,
        W_ = 0.56,
        D_ = 0.36,
        lid = new T.CylinderGeometry(D_ / 2, D_ / 2, W_, 14, 1, false, 0, PI),
        parts = [[new T.BoxGeometry(W_, 0.24, D_), wood, 0, 0.12, 0], [new T.BoxGeometry(W_ - 0.05, 0.03, D_ - 0.05), 0xffcf3f, 0, 0.245, 0]]
      for (const y of [0.075, 0.155]) parts.push([new T.BoxGeometry(W_ + 0.006, 0.008, D_ + 0.006), dark, 0, y, 0])
      for (const x of [-W_ / 2 + 0.03, W_ / 2 - 0.03, 0]) parts.push([new T.BoxGeometry(0.045, 0.246, D_ + 0.018), brass, x, 0.122, 0])
      for (let i = 0; i < 14; i++) parts.push([new T.CylinderGeometry(0.032, 0.032, 0.012, 10), i % 3 ? 0xffd84d : 0xf4b41f, -0.2 + 0.03 * i, 0.262 + 0.012 * (i % 3), 0.06 * sin(i * 2.3), 0.5 * sin(i), i, 0.5 * cos(i * 1.7)])
      const top = [[lid, wood, 0, 0, 0, 0, 0, PI / 2], [new T.BoxGeometry(W_, 0.02, D_), dark, 0, 0.004, 0]]
      for (const x of [-W_ / 2 + 0.03, W_ / 2 - 0.03, 0]) top.push([new T.CylinderGeometry(D_ / 2 + 0.009, D_ / 2 + 0.009, 0.045, 14, 1, false, 0, PI), brass, x, 0, 0, 0, 0, PI / 2])
      top.push([new T.BoxGeometry(0.075, 0.09, 0.03), brass, 0, 0.0, D_ / 2 + 0.012], [new T.BoxGeometry(0.018, 0.034, 0.012), 0x3a2410, 0, -0.008, D_ / 2 + 0.03])
      const g = forge(top)
      // (its hinge is at the back)
      g.translate(0, 0, D_ / 2).rotateX(-0.42).translate(0, 0.25, -D_ / 2)
      const all = forge(parts),
        both = new T.BufferGeometry()
      for (const k of ['position', 'normal', 'color']) both.setAttribute(k, new T.Float32BufferAttribute([...all.attributes[k].array, ...g.attributes[k].array], 3))
      return both
    },
    // fried chicken as it is made here, with crisp shallots, on a plate
    chicken() {
      const parts = [[new T.CylinderGeometry(0.27, 0.19, 0.05, 24), 0xf7f7f2, 0, 0.025, 0], [new T.TorusGeometry(0.262, 0.012, 6, 28), 0x3b78b8, 0, 0.05, 0, PI / 2]]
      // legs, a wing and a piece of the breast
      for (const [x, z, a, k] of [[-0.09, 0.05, 0.5, 1], [0.08, 0.08, 2.4, 0.95], [0.02, -0.09, 4.1, 1.05]]) {
        const c = cos(a),
          s = sin(a)
        parts.push([new T.SphereGeometry(0.082, 10, 8), 0xc4711f, x, 0.115, z, 0, a, 0.25, 1.25 * k, 0.85 * k, 0.95 * k], [new T.CylinderGeometry(0.024, 0.045, 0.13, 8), 0xb8641a, x + c * 0.11, 0.15, z - s * 0.11, 0, a, -1.15], [new T.SphereGeometry(0.026, 8, 6), 0xf3e3c4, x + c * 0.18, 0.18, z - s * 0.18])
      }
      parts.push([new T.SphereGeometry(0.09, 10, 8), 0xd08228, 0, 0.17, 0.01, 0, 0.6, 0.1, 1.15, 0.72, 0.9])
      for (let i = 0; i < 46; i++) {
        const a = i * 2.39996,
          r = 0.02 + 0.026 * Math.sqrt(i) + 0.02 * sin(i * 5)
        parts.push([new T.BoxGeometry(0.04, 0.012, 0.014), [0xe0a03a, 0xc97f22, 0xefbd58][i % 3], cos(a) * r, 0.215 - r * 0.62 + 0.012 * sin(i * 3), sin(a) * r, sin(i) * 0.7, i * 1.3, cos(i) * 0.7])
      }
      parts.push([new T.CylinderGeometry(0.045, 0.045, 0.01, 12), 0xcfe39a, 0.19, 0.06, -0.06, 0.3], [new T.CylinderGeometry(0.045, 0.045, 0.01, 12), 0xb6d77a, 0.17, 0.065, -0.13, -0.2], [new T.SphereGeometry(0.03, 8, 6), 0xd8321f, -0.19, 0.075, -0.07, 0, 0, 0, 1.6, 0.8, 0.8])
      return forge(parts)
    },
  }
  const shapes = {}
  const shapeOf = (kind) => (shapes[kind] ??= SHAPES[kind]())

  // ---- in the town: one body for each thing of the match, with a glow that gives it away from close by
  const POSTS = 128
  let root = null,
    skin = null,
    wall = null,
    foot = null, // how high the ground is under each post of the wall,
    stood = [0, 0, 0], // for which circle,
    due = 0, // how many of them have to be looked at again,
    turned = 0, // and where to go on with that
    halo = null
  const pool = []
  function build() {
    root = new T.Group()
    root.userData.moves = true
    skin = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
    halo = new T.CanvasTexture(
      (() => {
        const el = document.createElement('canvas'),
          g = el.getContext('2d')
        el.width = el.height = 64
        const f = g.createRadialGradient(32, 32, 0, 32, 32, 32)
        f.addColorStop(0, '#fff3b0ff')
        f.addColorStop(0.25, '#ffd84d99')
        f.addColorStop(1, '#ffb52000')
        g.fillStyle = f
        g.fillRect(0, 0, 64, 64)
        return el
      })(),
    )
    // the wall: streaks that rise in it, brightest where it meets the ground, gone some hundred metres up; and the light it
    // throws on the street to both sides. It is made of posts that each stand on the ground as high as it is there: the
    // ground hides nothing (it is painted, not solid), and a wall that began below it would lie over the whole street
    const at = new Float32Array((POSTS + 1) * 15),
      turn = new Float32Array((POSTS + 1) * 5),
      face = []
    foot = new T.BufferAttribute(new Float32Array((POSTS + 1) * 10), 2).setUsage(T.DynamicDrawUsage)
    for (let i = 0; i <= POSTS; i++) {
      const a = (i / POSTS) * 2 * PI
      for (let k = 0; k < 5; k++) {
        const n = i * 5 + k
        at.set([cos(a), k === 4 ? 1 : 0, sin(a)], n * 3)
        turn[n] = i / POSTS
        foot.array[n * 2 + 1] = k < 3 ? k - 1 : 0
        if (i < POSTS && k !== 2 && k !== 4) face.push(n, n + 5, n + 1, n + 1, n + 5, n + 6)
      }
    }
    const shape = new T.BufferGeometry()
    shape.setAttribute('position', new T.BufferAttribute(at, 3))
    shape.setAttribute('turn', new T.BufferAttribute(turn, 1))
    shape.setAttribute('foot', foot)
    shape.setIndex(face)
    wall = new T.Mesh(
      shape,
      new T.ShaderMaterial({
        transparent: true, depthWrite: false, side: T.DoubleSide, forceSinglePass: true,
        uniforms: { uTime: { value: 0 }, uR: { value: 1 }, uHigh: { value: 2.6 }, uBad: { value: 0 }, uNight: { value: 0 } },
        vertexShader: `uniform float uR, uHigh;
          attribute float turn;
          attribute vec2 foot;
          varying vec3 vAt;
          varying float vTurn, vUp, vSide;
          void main() {
            vec4 w = modelMatrix * vec4(position.xz * (1.0 + foot.y * 0.1 / uR), 0.0, 1.0).xzyw;
            vUp = position.y * uHigh;
            w.y = foot.x + vUp + 0.003;
            vAt = w.xyz;
            vTurn = turn;
            vSide = foot.y;
            gl_Position = projectionMatrix * viewMatrix * w;
          }`,
        fragmentShader: `${PLAINLY}uniform float uTime, uR, uHigh, uBad, uNight;
          varying vec3 vAt;
          varying float vTurn, vUp, vSide;
          float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
          void main() {
            float up = vUp, f = clamp(up / uHigh, 0.0, 1.0);
            float along = vTurn * uR * 6.2831853;
            // (as many streaks for every metre, whether the circle is wide or narrow)
            float n = max(12.0, floor(uR * 60.0)), c = vTurn * n, k = floor(c), x = abs(fract(c) - 0.5);
            float seed = hash(vec2(k, 3.0));
            float run = fract(up * (0.5 + seed * 0.7) - uTime * (0.12 + seed * 0.2) + seed * 7.0);
            float streak = smoothstep(0.42, 0.05, x) * smoothstep(0.0, 0.1, run) * smoothstep(1.0, 0.15, run) * step(0.35, seed);
            float grid = smoothstep(0.93, 1.0, abs(fract(up * 7.0 - uTime * 0.05) * 2.0 - 1.0)) * 0.25;
            // (its foot is a bright line, which stays one from far away)
            float away = distance(vAt, cameraPosition), foot = exp(-up * 90.0 / (1.0 + away * 1.8));
            float a = (0.21 + 0.38 * streak + grid) * pow(1.0 - f, 1.6) + 0.45 * foot;
            // (on the street: less and less to both sides)
            if (vSide != 0.0) a = 0.42 * pow(1.0 - abs(vSide), 2.0);
            // (not a curtain before your nose when you stand in it)
            a *= smoothstep(0.02, 0.16, away);
            vec3 ink = mix(vec3(0.05, 0.3, 1.0), vec3(1.0, 0.09, 0.05), uBad);
            gl_FragColor = vec4(mix(ink, vec3(1.0), 0.3 * streak + 0.3 * foot), a * mix(1.0, 0.8, uNight));
            #include <colorspace_fragment>
          }`,
      }),
    )
    wall.renderOrder = 45
    wall.frustumCulled = false
    root.add(wall)
    scene.add(root)
    root.visible = false
  }
  function body(i, kind) {
    let b = pool[i]
    if (!b) {
      b = pool[i] = { mesh: new T.Mesh(shapeOf(kind), skin), glow: new T.Sprite(new T.SpriteMaterial({ map: halo, transparent: true, depthWrite: false, fog: false, blending: T.AdditiveBlending })), kind }
      b.mesh.castShadow = true
      b.mesh.userData.moves = b.glow.userData.moves = true
      b.glow.renderOrder = 46
      b.mesh.scale.setScalar(MAN)
      root.add(b.mesh, b.glow)
    }
    if (b.kind !== kind) b.mesh.geometry = shapeOf((b.kind = kind))
    return b
  }
  return {
    shapeOf,
    get made() {
      return !!root
    },
    // everything there once, so that the first match does not stutter
    warm() {
      if (!root) build()
      root.visible = true
      Object.keys(SHAPES).forEach((k, i) => {
        const b = body(i, k)
        b.mesh.visible = b.glow.visible = true
      })
    },
    hide() {
      if (root) root.visible = false
    },
    // the wall of the circle. bad: you are outside of it
    ring(c, bad) {
      root.visible = true
      const u = wall.material.uniforms
      wall.visible = !!c
      if (!c) return
      wall.position.set(c.x, 0, c.z)
      wall.scale.set(c.r, 1, c.r)
      // (while it closes in, a few posts at a time are set on the ground again; all of them at once for another circle)
      const far = max(Math.abs(c.x - stood[0]), Math.abs(c.z - stood[1]), Math.abs(c.r - stood[2]))
      if (far > 0) (due = POSTS), (stood = [c.x, c.z, c.r])
      if (due > 0) {
        const n = far > 0.3 ? POSTS : 12
        for (let k = 0; k < n; k++, turned = (turned + 1) % POSTS) {
          const a = (turned / POSTS) * 2 * PI,
            y = landAt(c.x + cos(a) * c.r, c.z + sin(a) * c.r)
          for (let j = 0; j < 5; j++) foot.array[(turned * 5 + j) * 2] = y
          if (!turned) for (let j = 0; j < 5; j++) foot.array[(POSTS * 5 + j) * 2] = y
        }
        due -= n
        foot.needsUpdate = true
      }
      u.uTime.value = time
      u.uR.value = c.r
      u.uBad.value += ((bad ? 1 : 0) - u.uBad.value) * 0.08
      u.uNight.value = dusk ? 1 : 0
    },
    // a thing: where it lies, how it is turned, how much of a glow (0: none). null: not to be seen
    thing(i, kind, p, turn = 0, glow = 0, big = 1) {
      const b = p ? body(i, kind) : pool[i]
      if (!b) return
      b.mesh.visible = !!p
      b.glow.visible = !!p && glow > 0.01
      if (!p) return
      b.mesh.position.set(p.x, p.y, p.z)
      b.mesh.rotation.y = turn
      b.mesh.scale.setScalar(MAN * big)
      if (!b.glow.visible) return
      const s = 0.03 + 0.006 * sin(time * 3 + i)
      b.glow.position.set(p.x, p.y + 0.009, p.z)
      b.glow.scale.set(s, s, 1)
      b.glow.material.opacity = glow * (0.65 + 0.35 * sin(time * 4.2 + i * 1.7))
    },
    clear() {
      for (const b of pool) if (b) b.mesh.visible = b.glow.visible = false
      if (wall) wall.visible = false
      if (root) root.visible = false
    },
  }
})()
