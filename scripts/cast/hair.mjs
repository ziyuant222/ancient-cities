import {
  V,
  sin,
  cos,
  abs,
  max,
  min,
  smooth,
  bell,
  hypot,
  lerp,
  loft,
  tau,
  curve,
} from './weave.mjs'

// Measure the scalp on this head. Intersect the horizontal section of the
// head mesh with the radial plane through the ear / forehead. Cache the
// section in a small angular grid so that flyaway roots use the same fit.
function contour(g, eye, center, A, D, hairline) {
  const { vertices, indices } = g.parts.find((q) => q.name === 'profile')
  const cuts = []
  for (let j = 0; j < indices.length; j += 3) {
    const v = indices.slice(j, j + 3).map((i) => vertices[i].p)
    if (v.some((q) => q[1] > eye - 0.085)) cuts.push(v)
  }
  const n = 144,
    grid = []
  for (let i = 0; i < n; i++) {
    const theta = (tau * i) / n,
      a = Math.atan2(sin(theta), cos(theta))
    const y = eye + hairline(a)
    const dx = A * sin(a),
      dz = -D * cos(a)
    let longest = 0
    for (const tri of cuts) {
      let prev
      for (let k = 0; k < 3; k++) {
        const p = tri[k],
          q = tri[(k + 1) % 3]
        if (p[1] > y === q[1] > y) continue
        const t = (y - p[1]) / (q[1] - p[1])
        const x = lerp(p[0], q[0], t),
          z = lerp(p[2], q[2], t) - center
        const h = x * dz - z * dx
        if (prev && prev.h * h <= 0) {
          const u = prev.h / (prev.h - h || 1)
          const r = abs(dx) > abs(dz) ? lerp(prev.x, x, u) / dx : lerp(prev.z, z, u) / dz
          if (r > longest) longest = r
        }
        prev = { x, z, h }
      }
    }
    grid.push(longest > 0 ? min(longest, abs(a) < 1.34 ? 1.2 : 1.015) : 0.88)
  }
  return (a) => {
    const u = n * (1 + a / tau),
      i = Math.floor(u)
    return lerp(grid[i % n], grid[(i + 1) % n], u - i)
  }
}
function scalp(g, era) {
  const { woman, eyes, H, age, seed, skin, point } = g.actor
  const eye = eyes[1][1]
  const top = Array.from(skin.keys(), point).filter((q) => q[1] > eye - 0.003)
  const back = max(...top.map((q) => q[2])),
    front = min(...top.map((q) => q[2]))
  const center = (back + front) * 0.5
  const B = H - eye,
    A = woman ? 0.0735 : 0.0761,
    D = (back - front) * 0.5
  const cap = era === 'qing' && !woman
  const frost = age > 55 ? 0.62 : age > 40 ? 0.21 : 0.01
  const hairline = (a) => {
    const [off] = loft(
      [
        [0, 0.048],
        [0.32, 0.052],
        [0.62, 0.046],
        [0.858, 0.036],
        [0.99, 0.021],
        [1.13, -0.005],
        [1.21, -0.011],
        [1.31, 0.007],
        [1.54, 0.019],
        [1.72, 0.018],
        [2, -0.017],
        [2.35, -0.058],
        [3.15, -0.079],
      ],
      abs(a),
    )
    return (cap ? max(0.022, off) : off) + 0.0015 * sin(seed + a * 8) + 0.00065 * sin(37 * a)
  }
  const roots = contour(g, eye, center, A, D, hairline)
  const section = (h) =>
    loft(
      [
        [-1, 0.47, 0.59, 0.09],
        [-0.74, 0.68, 0.745, 0.092],
        [-0.39, 0.894, 0.925, 0.05],
        [0, 1, 1, 0],
        [0.26, 1, 0.993, 0.014],
        [0.56, 0.955, 0.91, 0.03],
        [0.76, 0.81, 0.744, 0.04],
        [0.91, 0.591, 0.478, 0.03],
        [1, 0.26, 0.224, 0.026],
        [1.055, 0.001, 0.001, 0.016],
      ],
      h,
    )
  function place(angle, t, extra = 0) {
    const a = Math.atan2(sin(angle), cos(angle))
    const root = roots(a)
    const h = lerp(hairline(a), B * 1.059, t)
    const [radius, depth, shift] = section(h / B)
    const sweep = t * sin(Math.PI * t) * 0.46
    const comb = a + sin(a * 1.26) * sweep + 0.026 * sin(3 * a + 4 * t + seed) * t
    const ridge =
      cos(18 * a + 0.43 * sin(5 * a + 5 * t)) + 0.47 * sin(42 * a + 0.3 * sin(3 * t + seed))
    const roll = (woman ? 0.0118 : 0.0043) * bell((t - 0.42) / 0.4)
    const part =
      0.00185 * ridge + 0.00051 * cos(8 * a + 4 * t) - (woman ? 0.003 : 0) * bell(a / 0.074)
    const fullness = (0.0045 + part + roll) * smooth(0, 0.204, t) * (1 - t ** 10) + extra
    const ear = bell((abs(a) - 1.55) / 0.36) * smooth(0.05, 0.0, h)
    const r = smooth(0.0, 0.173, t)
    return [
      sin(comb) * (A * lerp(root - 0.017, radius, r) + fullness) - Math.sign(a) * ear * 0.007 * r,
      eye + h + roll * t + smooth(0.46, 1, t) * 0.005,
      center + shift * D * r - cos(comb) * (D * lerp(root - 0.017, depth, r) + fullness),
    ]
  }
  g.ring('coiffure', 'hair', 5, 130, 28, (a, t) => ({
    p: place(a + Math.PI, t),
    detail: frost,
    dye: 1,
    ao: 0.94 + 0.153 * cos(18 * a + t * 0.73),
  }))
  const n = woman ? 138 : 65
  for (let i = 0; i < n; i++) {
    const a = i * 2.39996 + seed,
      delta = sin(a * 27) * 0.037
    g.thread(
      'parting',
      'hair',
      5,
      (t) => place(a + delta * (1 - t), 0.026 + 0.789 * t, 0.001 + 0.00067 * cos(i * 87)),
      (t) => 0.00029 * (1 - t ** 4),
      14,
      3,
      { rate: 0.12, detail: frost, ao: () => 1.05 + 0.29 * sin(i) },
    )
  }
  if (!cap) {
    // Fine broken strands bridge the hairline instead of a black cut-out.
    for (let i = 0; i < (woman ? 130 : 66); i++) {
      const a = woman
        ? -1.42 + (2.84 * (i + 0.42 * sin(i * 71))) / 130
        : (i % 2 ? -1 : 1) * (1.04 + (0.49 * i) / 66)
      const s = a > 0 ? 1 : -1,
        h = sin(i * 37.15),
        v = 0.00061 + 0.00197 * abs(h)
      const root = place(a, 0.02, 0.00125)
      root[1] -= v
      const end = place(a + s * (0.028 + 0.019 * h), 0.172, 0.0014)
      const mid = place(a + s * 0.018, 0.09, 0.0023)
      g.thread(
        'down',
        'brow',
        5,
        [root, mid, end],
        (t) => 0.000083 + 0.000111 * sin(2.7 * t),
        5,
        3,
        { rate: 0.13, detail: 0.36 + 0.175 * h, ao: () => 1 + 0.33 * h },
      )
    }
    for (const s of [-1, 1]) {
      for (let i = 0; i < (woman ? 22 : 9); i++) {
        const a = s * (1.132 + (0.138 * i) / (woman ? 22 : 9))
        const from = place(a + 0.024 * s, 0.146, 0.0023)
        const end = place(a, 0.027, 0.0016)
        const h = sin(i * 10.653)
        const d = woman ? 0.015 + 0.006 * h : 0.008 + 0.004 * h
        const tip = V.add(end, [s * (0.0029 + 0.0011 * h), -d, 0.0009 * h])
        g.thread(
          'wisp',
          'hair',
          5,
          [from, V.add(end, [s * 0.002, 0, -0.003]), V.add(tip, [s * 0.0008, 0.005, 0.0016]), tip],
          (t) => (0.00031 + 0.00015 * h) * (1 - 0.92 * t * t),
          8,
          3,
          { rate: 0.14, detail: frost },
        )
      }
    }
  }
  return { eye, center, A, D, H, frost, place }
}
function knot(g, base, era) {
  const { H, center, frost, place } = base
  const { id, age } = g.actor
  const high = era === 'tang' ? id === 'shawl' || id === 'lute' : era === 'song' && id === 'lute'
  const x0 = id === 'shawl' ? -0.008 : 0.005
  const y = H + (high ? 0.017 : era === 'qing' ? -0.073 : -0.036),
    z = center + (high ? 0.031 : 0.089)
  const K = high ? (id === 'lute' ? 1.134 : 1) : era === 'qing' ? 0.924 : 0.796
  const locks = high ? 2 : 1
  for (let j = 0; j < locks; j++) {
    const s = j ? -1 : 1
    function roll(a, t, h = 0) {
      const [w, d, dx, dy, dz] = loft(
        [
          [0, 0.019, 0.016, 0, -0.035, 0.01],
          [0.19, 0.033, 0.032, 0.001, -0.016, 0],
          [0.37, 0.037, 0.04, 0.012, 0.006, -0.008],
          [0.62, 0.034, 0.038, 0.016, 0.031, -0.006],
          [0.79, 0.029, 0.03, 0.013, 0.042, 0.001],
          [0.91, 0.02, 0.021, 0.007, 0.048, 0.004],
          [1, 0.00005, 0.00005, 0.003, 0.05, 0.005],
        ],
        t,
      )
      const k = 0.00122 * cos(11 * a + t * 3) + h
      const angle = a + sin(t * 2.4) * 0.77
      const phi = (t - 0.43) * 1.02
      const xo = s * dx + (high ? 1 : 1.27) * sin(angle) * (w + k)
      const zo = dz - cos(angle) * (d + k) + 0.006 * s
      return [
        x0 + K * (xo * cos(phi) - zo * sin(phi) - 0.009 * t * t),
        y + K * (dy + 0.004 * sin(angle) * t + s * 0.005 * t),
        z + K * (zo * cos(phi) + xo * sin(phi)),
      ]
    }
    g.ring('coil', 'hair', 5, 40, 21, (a, t) => ({
      p: roll(a, t),
      ao: 0.98 + 0.175 * cos(11 * a + t * 3),
      detail: frost,
      dye: 0.51,
    }))
    for (let n = 0; n < 22; n++)
      g.thread(
        'lock',
        'hair',
        5,
        (t) => roll(n * 2.399 + t * 0.13, t, 0.00091),
        (t) => 0.00044 * (1 - 0.85 * t),
        14,
        3,
        { rate: 0.21, detail: frost },
      )
  }
  const pin = [x0, y + 0.005, z - 0.021]
  const at = (t) => V.add(pin, [0.177, 0.021, -0.024], t - 0.5)
  g.thread('hairpin', 'metal', 5, at, 0.00126, 8, 8, { rate: 0.54 })
  if (id === 'weaver') return
  function flower(tip, a, K) {
    // Petals are shallow curved sheets made from a single pin. Petal tips
    // and the central bead face the wearer’s temple.
    const normal = [sin(a), 0.156, -cos(a)],
      side = [cos(a), 0, sin(a)]
    for (let j = 0; j < 6; j++) {
      const u = (j * tau) / 6
      const petal = (t, v) => {
        const x = K * (0.002 + t * 0.0106),
          y = K * v * sin(Math.PI * t) ** 0.55 * 0.0044
        let p = V.add(tip, side, x * cos(u) - y * sin(u))
        p[1] += sin(u) * x + cos(u) * y
        p = V.add(p, normal, K * (0.002 * t * t + 0.0012 * v * v + 0.00066 * sin(t * 5)))
        return p
      }
      g.sheet(
        'petal',
        'metal',
        5,
        4,
        6,
        (v, t) => ({ p: petal(t, v * 2 - 1), ao: 0.83 + 0.16 * sin(3 * t) }),
        { rate: 0.76 },
      )
      g.thread('midrib', 'metalDark', 5, (t) => V.add(petal(t, 0), normal, 0.0002), 0.00025, 5, 3, {
        rate: 0.24,
      })
    }
    g.oval(
      'stone',
      'pearl',
      5,
      V.add(tip, normal, 0.0024),
      [0.0039 * K, 0.004 * K, 0.0037 * K],
      12,
      8,
    )
  }
  const head = at(0.99)
  flower(head, 1.03, 0.86)
  if (!high || era !== 'tang') return
  const theta = -0.806
  const tip = place(theta, 0.51, 0.0054)
  const leaf = place(theta - 0.218, 0.536, 0.0014)
  g.thread('pin', 'metal', 5, [tip, V.add(pin, [-0.021, 0, -0.012])], 0.00116, 8, 6, { rate: 0.65 })
  flower(tip, theta, 1.19)
  flower(leaf, theta - 0.218, 0.745)
  if (id === 'shawl') {
    for (let n = 0; n < 2; n++) {
      const from = V.add(tip, [-0.003 * n, -0.009, -0.004])
      const end = V.add(from, [-0.005, -0.019 - 0.01 * n, -0.006])
      g.thread('filigree', 'metal', 5, [from, end], 0.00038, 6, 4, { rate: 0.44 })
      g.oval('drop', 'pearl', 5, end, [0.0021, 0.0032, 0.0021], 9, 6)
    }
  }
}
function wrap(g, era, base) {
  const { id } = g.actor,
    { H, eye, center, A, D } = base
  const qing = era === 'qing',
    official = id === 'official' || id === 'guard',
    straw = id === 'boatman'
  const smoothCap = id === 'porter' || id === 'trader'
  const rise = official ? 0.048 : smoothCap ? 0.01 : 0.021
  const level = eye + 0.039
  const profile = qing
    ? [
        [0, 0.98, 0.97, 0],
        [0.16, 1.15, 1, 0.001],
        [0.34, 1.08, 1, 0.005],
        [0.8, 0.76, 0.79, 0],
        [1, 0, 0, 0],
      ]
    : [
        [0, 0.94, 0.86, 0],
        [0.086, 1.025, 0.962, 0],
        [0.29, 1.058, 1.01, 0.002],
        [0.49, 1.047, 0.996, 0.012],
        [0.74, 0.956, 0.912, 0.018],
        [0.887, 0.786, 0.768, 0.023],
        [0.967, 0.526, 0.464, 0.027],
        [1, 0.003, 0.003, 0.021],
      ]
  const top = H + rise + 0.013
  const dome = (u, t) => {
    const [w, d, shift] = loft(profile, t)
    const arc =
      sin(9 * u + 4 * t) * 0.0011 +
      0.0008 * sin(u * 3 + 9 * t) +
      0.0023 * sin(37 * t + 3 * cos(u * 2)) * bell((t - 0.31) / 0.27)
    return [
      sin(u) * ((A + 0.016) * w + arc),
      lerp(level, top, t) -
        0.031 * (1 - t) * (0.48 - 0.5 * cos(u)) +
        0.006 * sin(2 * u) * (1 - t) +
        0.009 * bell((t - 0.869) / 0.18) * cos(2 * u + 0.72),
      center + shift - cos(u) * ((D + 0.015) * d + arc),
    ]
  }
  g.ring('cap', smoothCap ? 'hemp' : 'hat', 5, 44, 23, (u, t) => ({
    p: dome(u, t),
    ao: 0.93 + 0.165 * sin(37 * t + 3 * cos(2 * u)),
  }))
  g.ring(
    'fold',
    smoothCap ? 'hemp' : 'hat',
    5,
    36,
    6,
    (u, t) => {
      const v = 0.059 + 0.141 * t + 0.096 * sin(u * 1.4) * sin(u * 0.5)
      const p = dome(u, v),
        thick = 0.0028 + 0.002 * sin(Math.PI * t)
      return { p: V.add(p, [thick * sin(u), 0, -thick * cos(u)]), ao: 0.74 + 0.15 * cos(v * 62) }
    },
    { rate: 0.6 },
  )
  if (straw) {
    const t = H + 0.097
    g.ring('reed hat', 'straw', 5, 48, 19, (u, r) => {
      const k = 0.231 * (1 - r) + 0.002
      return {
        p: [
          k * sin(u),
          t - 0.132 * (1 - r) ** 1.12 + 0.008 * cos(2 * u) * (1 - r),
          center - k * cos(u),
        ],
        ao: 0.84 + 0.11 * sin(94 * r),
      }
    })
    g.thread(
      'brim',
      'hemp',
      5,
      (v) => [
        0.233 * sin(tau * v),
        t - 0.132 + 0.008 * cos(2 * tau * v),
        center - 0.233 * cos(tau * v),
      ],
      0.0034,
      48,
    )
  } else if (qing) {
    if (official) {
      g.ring('tassel', 'tassel', 5, 46, 10, (u, t) => ({
        p: [
          0.095 * sin(u) * (1 - t),
          top + 0.002 - 0.071 * (1 - t) ** 1.6,
          center - 0.106 * cos(u) * (1 - t),
        ],
        ao: 0.95 + 0.16 * cos(u * 23),
      }))
      g.oval('button', 'metal', 5, [0, top + 0.006, center], [0.011, 0.013, 0.011])
    }
    const start = [0.002, eye + 0.018, center + D + 0.003]
    const tail = (t) => [
      0.016 * sin(t * 4),
      start[1] - 0.42 * t,
      start[2] + 0.037 * sin(min(1, t * 3) * 1.67) + 0.043 * t,
    ]
    for (let j = 0; j < 3; j++)
      g.thread(
        'plait',
        'hair',
        (q) => ({ 5: smooth(eye - 0.188, eye, q[1]), 3: smooth(eye, eye - 0.188, q[1]) }),
        (t) =>
          V.add(tail(t), [0.006 * sin(59 * t + j * 2.094), 0, 0.005 * cos(59 * t + j * 2.094)]),
        (t) => 0.0076 * (1 - t * 0.56),
        36,
        5,
        { rate: 0.73 },
      )
  } else if (official && era === 'song') {
    for (const s of [-1, 1])
      g.sheet(
        'wing',
        'hat',
        5,
        3,
        15,
        (u, t) => [
          s * (0.018 + 0.219 * t),
          eye + 0.043 + 0.021 * t + (u - 0.5) * (0.022 - 0.012 * t),
          center + 0.095 + t * 0.045,
        ],
        { rate: 0.75 },
      )
  } else if (!smoothCap) {
    for (const s of [-1, 1]) {
      g.sheet(
        'ties',
        'hat',
        5,
        4,
        14,
        (u, t) => {
          const k = (u - 0.5) * (0.027 - 0.004 * t)
          return {
            p: [
              s * (0.02 + 0.061 * sin(t * 1.8)) + k,
              eye + 0.065 - 0.115 * t + 0.2 * k,
              center + 0.076 + 0.064 * sin(1.57 * t) + k * 0.67,
            ],
            ao: 0.84 + 0.126 * sin(u * 7),
          }
        },
        { rate: 0.63 },
      )
    }
  }
}
export function dressHair(g, era) {
  const base = scalp(g, era)
  if (g.actor.woman) knot(g, base, era)
  else wrap(g, era, base)
}
