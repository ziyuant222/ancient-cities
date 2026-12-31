// A tailor works in metres on a particular rig. Local coordinates: +y up,
// -z in front, x negative on the wearer's left. All garments retain their
// positions relative to that person's joints through every level of detail.
import {
  V,
  loft,
  lerp,
  clamp,
  bell,
  sin,
  cos,
  tau,
  min,
  max,
  abs,
  smooth,
  mixBones,
  hypot,
} from './weave.mjs'

function pattern(g, era) {
  const a = g.actor,
    { id, woman, age, J, neck, shoulder: S, hip, waist, breadth: b, H } = a
  const plain = id === 'boatman' || id === 'porter'
  const patrol = id === 'guard',
    ceremony = id === 'official'
  const dance = id === 'lute',
    scarf = era === 'tang' && (id === 'shawl' || dance)
  const open = woman || (era !== 'qing' && plain)
  const K = H / 1.7,
    width = b * (id === 'trader' || id === 'weaver' ? 1.087 : 1.025)
  const belt =
    waist + (woman ? (era === 'tang' ? 0.038 : era === 'qing' ? -0.093 : -0.037) : -0.087)
  const waistW = width * (woman ? 0.916 : 0.869)
  const front = woman ? 0.156 : id === 'trader' ? 0.155 : 0.139
  const back = woman ? 0.058 : 0.103
  const clothTop = neck + 0.009
  const lap = woman && era === 'tang'
  const collar = era === 'qing' || !open
  const hem = woman
    ? era === 'tang'
      ? 0.069
      : 0.082
    : patrol || plain
      ? 0.4
      : ceremony
        ? 0.227
        : 0.265
  const fullness = woman
    ? dance
      ? 0.313
      : id === 'shawl'
        ? 0.277
        : 0.241
    : plain || patrol
      ? 0.218
      : 0.266
  const salt = a.seed
  function spine(y) {
    if (y > J[2][1]) return mixBones(2, 3, smooth(J[2][1], J[3][1], y))
    if (y > J[1][1]) return mixBones(1, 2, smooth(J[1][1], J[2][1], y))
    return mixBones(0, 1, smooth(J[0][1], J[1][1], y))
  }
  // Cut a yoke whose upper edge is an actual neck hole. The inner folded
  // binding traces this same edge, even where it dips down to the breast.
  const yoke = [
    [belt - 0.025, waistW * 0.994, front * 0.948, back * 0.94],
    [belt + 0.014, waistW, front, back],
    [S - 0.126, width * 0.988, front + (woman ? 0.009 : 0.015), back + 0.003],
    [S - 0.059, width * 1.038, front * 0.97, back + 0.011],
    [S + 0.002, width * 1.014, front * 0.821, back + 0.013],
    [S + 0.037, width * 0.918, woman ? 0.104 : 0.107, back * 0.958],
    [S + 0.061, width * 0.73, 0.094, back * 0.86],
    [clothTop, woman ? 0.059 : 0.071, woman ? 0.078 : 0.086, woman ? 0.041 : 0.052],
  ].sort((a, b) => a[0] - b[0])
  const lower = belt - 0.021
  function blouse(u, t, pad = 0) {
    const angle = Math.atan2(sin(u), cos(u)),
      s = sin(u),
      c = cos(u)
    const z0 = lower + (clothTop - lower) * t
    const [w, frontDepth, backDepth] = loft(yoke, z0)
    const neckDip =
      (collar ? (era === 'qing' ? 0.013 : 0.031) : lap ? 0.093 : 0.057) *
      max(0, c) ** (collar ? 1.5 : 3.1)
    const bias = smooth(0.61, 1, t)
    const y = z0 - neckDip * bias
    const rib = sin(u * 15 + salt + 3 * t) + 0.51 * cos(u * 24 - salt - 5 * t)
    const crease =
      sin(57 * y + 5 * s + angle * 3 + sin(u * 5 + salt)) + 0.35 * cos(113 * y + 4 * c + salt)
    const fold =
      (0.0021 * crease +
        0.0017 * rib +
        0.0024 * bell((t - 0.22) / 0.14) * sin(23 * u + t * 8 + salt)) *
      smooth(0, 0.14, t) *
      (1 - bias)
    const d = pad + fold
    const x = (w + d) * s
    const z =
      (backDepth - frontDepth) * 0.5 -
      c * ((frontDepth + backDepth) * 0.5 + d) -
      neckDip * bias * (woman ? 0.711 : 0.352)
    const shade = 0.942 + fold * 12 - 0.074 * bell((y - belt - 0.036) / 0.014) - 0.079 * bias
    return { p: [x, y, z], ao: shade, w: spine(y) }
  }
  function lowerRobe(u, t, pad = 0) {
    const x = sin(u),
      z = -cos(u),
      top = belt + 0.013,
      lift = sin(7 * u + salt)
    const y = lerp(hem + 0.004 * lift + 0.005 * cos(5 * u), top, t)
    const down = 1 - t,
      pleat = u * (woman ? 24 : 17) + salt + sin(3 * u + down) * 0.57 + sin(down * 6 + u * 4) * 0.17
    const soft = sin(pleat) * 0.73 + 0.37 * sin(2 * pleat) + 0.37 * cos(pleat * 0.51 - 1.4 * t)
    const fall =
      (woman ? 0.011 : 0.007) * soft * (0.35 + 0.65 * down ** 0.55) +
      0.006 * sin(8 * u + 4 * down) * down
    const hipExtra = woman ? 0.017 : 0.013
    const gather = hipExtra * bell((y - hip) / 0.135)
    const w = lerp(waistW, fullness, down ** 0.93) + gather
    const f =
      lerp(front, woman ? 0.236 : 0.211, down ** 1.51) - 0.012 * bell((y - hip - 0.027) / 0.119)
    const b =
      lerp(back, woman ? 0.238 : 0.205, down ** 0.901) + 0.02 * bell((y - hip + 0.042) / 0.104)
    const rad = pad + fall
    const p = [x * (w + rad), y, z * ((f + b) * 0.5 + rad) + (b - f) * 0.5]
    let wgt = spine(y)
    if (y < hip + 0.044) {
      const right = smooth(-0.94, 0.94, x)
      const t = clamp((hip + 0.044 - y) / (hip + 0.044 - hem)) ** 0.875
      const step = t * (1.03 - 0.13 * x * x)
      wgt = { 0: 1 - min(1, step), 32: (1 - right) * step, 33: right * step }
    }
    return {
      p,
      w: wgt,
      dye: smooth(hip + 0.023, hip - 0.161, y),
      ao: 0.938 + soft * 0.078 - 0.13 * smooth(0.92, 0.993, t),
    }
  }
  return {
    ...a,
    era,
    K,
    plain,
    patrol,
    ceremony,
    scarf,
    dance,
    open,
    collar,
    belt,
    waistW,
    hem,
    front,
    back,
    clothTop,
    lower,
    lap,
    spine,
    blouse,
    lowerRobe,
  }
}
function tunic(g, m) {
  const { woman, id, era, belt, blouse, spine, waistW, front, back, open, lowerRobe, hem, lap } = m
  g.ring('tunic', 'coat', 3, 68, 25, blouse)
  const trim = woman && id !== 'weaver' ? 'lapel' : 'coat'
  const collarBand = (type, from, to, pad, rate = 1) => {
    g.ring(
      'neck binding',
      type,
      3,
      64,
      5,
      (u, t) => {
        const h = lerp(from, to, t)
        const { p, w } = blouse(u, h, pad + 0.0009 * sin(t * 3.14159))
        return { p, w, ao: 0.89 + 0.09 * sin(t * 3.14159) }
      },
      { rate },
    )
  }
  collarBand('ivory', 0.979, 1, 0.0026)
  collarBand(era === 'qing' ? 'ink' : trim, 0.931, 0.983, 0.0032)
  collarBand('piping', 0.928, 0.94, 0.0036, 0.57)
  g.ring(
    'inner collar',
    'ivory',
    3,
    60,
    3,
    (u, t) => {
      const { p, w } = blouse(u, 1, 0.0026 - 0.015 * t)
      p[1] -= 0.012 * t
      return { p, w, ao: 1 - t * 0.59 }
    },
    { rate: 0.57 },
  )
  if (open && era !== 'qing') {
    if (lap) {
      collarBand('lapel', 0.889, 0.948, 0.0043)
      collarBand('piping', 0.892, 0.904, 0.0057, 0.6)
    } else {
      // The edge of the closing panel runs continuously from the inner
      // collar into the belt. Neither strip projects through the yoke.
      g.sheet(
        'overlap',
        woman ? 'lapel' : 'lining',
        3,
        7,
        38,
        (u, t) => {
          const v = 0.019 + 0.885 * t
          return blouse(
            lerp(0.873, 0.036, t ** 1.33) + (0.108 + 0.034 * t) * (u - 0.5),
            v,
            0.0046 + 0.0015 * sin(u * 3.14),
          )
        },
        { flip: true },
      )
    }
  } else {
    const frog = era === 'qing'
    const biasLine = (u, v) => {
      const a = lerp(frog ? 1.312 : 0.931, frog ? 0.036 : 0.381, v ** (frog ? 2 : 1.36))
      return blouse(a + 0.048 * (u - 0.5), 0.112 + 0.823 * v, 0.0044)
    }
    g.sheet('overlap', frog ? 'ink' : 'lining', 3, 4, 18, biasLine, { flip: true })
    for (const t of frog ? [0.13, 0.35, 0.56, 0.72, 0.87] : [0.87]) {
      const { p, w } = biasLine(0.5, t)
      g.oval('button', frog ? 'leather' : 'metal', w, p, [0.005, 0.0047, 0.005], 10, 7)
      if (frog)
        g.thread(
          'loop',
          'ink',
          w,
          [V.add(p, [0, 0, 0.02]), V.add(p, [0.006, 0, 0]), V.add(p, [0, 0, -0.022])],
          0.002,
          7,
          5,
        )
    }
  }
  const bottom = woman ? (lap && id !== 'skirt' ? 'brocade' : 'skirt') : 'coat'
  g.ring('folds', bottom, 0, woman ? 112 : 84, 31, lowerRobe)
  for (const [kind, start, h, pad] of [
    [woman ? 'sash' : 'lining', 0.002, woman ? 0.021 : 0.016, 0.002],
    ['piping', 0.022, 0.003, 0.0023],
  ]) {
    g.ring(
      'hem',
      kind,
      0,
      woman ? 112 : 84,
      3,
      (u, t) => lowerRobe(u, (start + t * h) / (belt - hem), pad),
      { rate: 0.61 },
    )
  }
  if ((era === 'song' && woman) || (era === 'qing' && woman)) {
    const long = era === 'song'
    // Open, straight sides over a skirt in Song. Later jacket edges are
    // shorter, and the top closes on the wearer's right.
    const height = long ? 0.36 : 0.737
    const y = (height - hem) / (belt + 0.013 - hem)
    const jacket = (angle, t, gap) => {
      const cut = lerp(y, 1, t),
        d = long ? 0.272 - 0.129 * t : 0
      return lowerRobe(d + angle * (1 - d / Math.PI), cut, gap)
    }
    g.sheet('outer panels', 'coat', 0, 66, 22, (u, v) => jacket(tau * u, v, 0.009), { flip: true })
    for (const k of [0, 1])
      g.sheet(
        'binding',
        long ? 'trim' : 'ink',
        0,
        4,
        20,
        (u, v) => jacket(k * tau + (0.5 - k) * 0.17 * u, v, 0.011),
        { flip: k === 0 },
      )
  }
  if (era === 'qing' && woman) return
  // A narrow belt covers both cut edges. It has two rolled edges rather
  // than a hard cylindrical band.
  const beltHeight = woman ? 0.056 : m.patrol ? 0.064 : 0.04
  const obi = (angle, v) => {
    const d =
      sin(Math.PI * v) * 0.0025 + 0.0105 + 0.001 * cos(8 * angle + v * 0.85) + 0.0011 * sin(v * 16)
    const y = belt + (v - 0.469) * beltHeight + 0.0051 * sin(angle + 2.4)
    const p = [
      sin(angle) * (waistW + d),
      y,
      (back - front) * 0.5 - cos(angle) * ((front + back) * 0.5 + d),
    ]
    return { p, w: spine(y), ao: 0.95 + 0.045 * sin(v * 10) }
  }
  g.ring('belt', woman ? 'trim' : 'leather', 0, 64, 10, obi)
  for (const v of [0.069, 0.927])
    g.ring(
      'selvedge',
      woman ? 'piping' : 'lining',
      0,
      64,
      2,
      (u, t) => {
        const q = obi(u, v + t * 0.039)
        q.p = V.add(q.p, [0.001 * sin(u), 0, -0.001 * cos(u)])
        return q
      },
      { rate: 0.45 },
    )
  if (!woman) {
    for (const angle of m.plain ? [0] : [-1.54, -1, -0.48, 0, 0.48, 1, 1.54]) {
      const { p, w } = obi(angle, 0.45)
      g.oval(
        'mount',
        m.plain ? 'metalDark' : 'metal',
        w,
        p,
        [angle ? 0.009 : 0.018, 0.011, angle ? 0.008 : 0.004],
        11,
        7,
      )
    }
  } else {
    for (const s of [-1, 1]) {
      const h = s > 0 ? 0.337 : 0.267
      g.sheet('pendant', 'trim', 0, 6, 19, (u, v) => {
        const angle =
          -0.29 +
          s * (0.054 + 0.117 * v) +
          (0.094 + 0.039 * cos(v * 3)) * (u - 0.5) +
          0.053 * sin(v * 5)
        const q = lowerRobe(
          angle,
          1 - (h * v + 0.005) / (belt - hem),
          0.011 + 0.009 * sin(v * 2.9) + 0.003 * cos(u * 7),
        )
        q.ao = 0.96 + 0.105 * cos(u * 7)
        return q
      })
    }
    const { p, w } = obi(-0.29, 0.38)
    g.oval('knot', 'trim', w, V.add(p, [0, 0, -0.004]), [0.018, 0.014, 0.015], 13, 8)
  }
}
function sleeves(g, m, s) {
  const { J, woman, era, plain, patrol, ceremony, scarf } = m
  const upper = s < 0 ? 7 : 11,
    fore = upper + 1,
    hand = fore + 1
  const [a, b, c] = [J[upper], J[fore], J[hand]]
  const wide = (ceremony && !patrol) || (era === 'song' && m.id === 'elder')
  const end = wide ? 2.045 : patrol || plain ? 1.88 : 1.973
  const k = woman ? 0.879 : 1
  // The shoulder head slopes into the sleeve. Its inside edge belongs to
  // the chest and the outside follows the arm. Folds concentrate inside
  // the elbow; approaching the cuff the full row belongs to the forearm.
  function cut(u, t, gap = 0) {
    const side = sin(u),
      back = -cos(u)
    const raised = t < 0,
      d = raised ? t * (a[1] - b[1]) : 0
    const anchor = raised ? a : t <= 1 ? V.mix(a, b, t) : V.mix(b, c, t - 1)
    const [w, z] = loft(
      [
        [-0.224, 0.014, 0.021],
        [-0.17, 0.046, 0.053],
        [-0.036, 0.069, 0.081],
        [0.163, 0.076, 0.089],
        [0.42, 0.07, 0.08],
        [0.791, 0.061, 0.073],
        [1, 0.071, 0.069],
        [1.22, 0.057, 0.066],
        [1.54, 0.062, 0.064],
        [1.776, 0.063, 0.069],
        [1.931, 0.049, 0.051],
        [2.12, 0.043, 0.042],
      ],
      t,
    )
    const taper = (wide ? 0.027 : era === 'song' && woman ? 0.011 : 0) * smooth(1, 1.82, t)
    const head = 1 - smooth(-0.247, 0.497, t)
    const wrinkle =
      (0.0047 * sin(31 * t + u * 0.7 + cos(u * 2.6) + s) + 0.0023 * sin(t * 52 - u * 2.5)) *
      (bell((t - 0.96) / 0.39) + 0.886 * bell((t - 1.72) / 0.23))
    const radius = wrinkle * 0.78 + 0.0022 * sin(8 * u - t * 2.5 + s) * (1 - head)
    const x = anchor[0] - s * head * 0.029 + side * ((w + taper) * k + gap + radius)
    const y =
      anchor[1] - d - head * 0.008 * s * side + 0.0019 * sin(u * 4 + t * 12) * smooth(0, 0.5, t)
    const depth = anchor[2] + back * ((z + taper) * k + gap + radius) + 0.009 * head
    const into = smooth(-0.26, 0.37, t + 0.179 * s * side)
    const bend = smooth(0.669, 1.276, t - 0.106 * back)
    const wgt = t < 0.489 ? mixBones(3, upper, into) : mixBones(upper, fore, bend)
    return { p: [x, y, depth], w: wgt, ao: 0.95 + wrinkle * 12 - 0.158 * head * max(0, -s * side) }
  }
  const fabric = 'coat'
  g.ring('sleeve', fabric, 3, 28, 43, (u, v) => cut(u, lerp(-0.224, end, v)), { flip: false })
  const rim = plain ? 0.119 : 0.149
  g.ring(
    'cuff',
    patrol ? 'leather' : m.lap ? 'lapel' : 'lining',
    3,
    28,
    5,
    (u, t) => {
      const q = cut(u, end - rim * (1 - t), 0.003 + 0.0011 * sin(Math.PI * t))
      q.ao = 0.98 - 0.08 * cos(7 * t)
      return q
    },
    { flip: false },
  )
  g.ring(
    'cuff piping',
    plain ? 'lining' : 'piping',
    3,
    28,
    3,
    (u, t) => cut(u, end - rim + 0.026 * t, 0.0045),
    { flip: false, rate: 0.56 },
  )
  g.ring(
    'cuff return',
    'lining',
    3,
    28,
    5,
    (u, t) => {
      const q = cut(u, end - 0.048 * t, 0.003 - 0.024 * t)
      q.ao = 0.84 - 0.64 * t
      return q
    },
    { flip: false, rate: 0.78 },
  )
  g.ring(
    'wrist',
    'ivory',
    fore,
    23,
    6,
    (u, t) => {
      const q = cut(u, end - 0.023 + (plain ? 0.108 : 0.066) * t, -0.01)
      q.ao = 0.74 + 0.14 * t
      return q
    },
    { flip: false, rate: 0.63 },
  )
  if (!scarf) return
  // Silk grazes the yoke, then the outer arm and turns behind the elbow.
  // Below the elbow a separate translation-only joint maintains gravity.
  const edge = s < 0 ? 30 : 31
  const backTie = (u, pad = 0) => [
    s * (0.103 + 0.07 * (u - 0.5)),
    m.shoulder + 0.017 - 0.038 * (u - 0.5) + 0.004 * sin(10 * u),
    0.067 + 0.01 * (u - 0.5) + 0.003 * sin(13 * u) + pad,
  ]
  if (s < 0) {
    const bridge = (u, v, pad = 0) => {
      const t = 2 * v - 1,
        low = 1 - t * t,
        p = backTie(u, pad)
      return {
        p: [
          -p[0] * t,
          p[1] - low * (0.044 + 0.048 * u),
          p[2] + low * (0.019 + 0.008 * u + 0.003 * sin(11 * u)),
        ],
        ao: 0.9 + 0.09 * sin(11 * u),
      }
    }
    g.sheet('silk at back', 'veil', 3, 12, 18, bridge, { flip: true })
    for (const u of [0, 0.956])
      g.sheet('back selvedge', 'piping', 3, 2, 18, (v, t) => bridge(u + 0.044 * v, t, 0.00091), {
        rate: 0.48,
      })
  }
  const root = (u, t, gap) => {
    const theta = s * (0.196 + 0.84 * t) + s * 1.076 * (u - 0.5)
    const f = cut(theta, lerp(-0.026, 1, t), gap + 0.012 + 0.004 * sin(12 * u + 3 * t))
    if (t < 0.62) {
      const r = 1 - smooth(0.294, 0.62, t)
      const q = loft(
        [
          [0, 0.103, 0.017, 0.067],
          [0.122, 0.111, 0.059, 0.031],
          [0.202, 0.118, 0.07, -0.013],
          [0.327, 0.135, 0.032, -0.09],
          [0.498, 0.156, -0.027, -0.115],
          [0.659, 0.186, -0.088, -0.126],
        ],
        t,
      )
      const x = s * (q[0] + 0.07 * (u - 0.5))
      const y = m.shoulder + q[1] - (0.038 - 0.019 * t) * (u - 0.5) + 0.004 * sin(10 * u) + gap
      const z = q[2] + 0.01 * (u - 0.5) + 0.003 * sin(u * 13 + t * 5) + gap * cos(t * 7)
      f.p = V.mix(f.p, [x, y, z], r)
      f.w = mixBones(3, upper, 0.78 * smooth(0.144, 0.512, t))
    }
    if (t > 0.574) {
      const r = smooth(0.574, 0.9, t)
      const h = 0.083 + 0.005 * sin(12 * u + t * 3) + gap
      const q = [b[0] + s * h, b[1] + (1 - t) * 0.257, b[2] - 0.023 + 0.094 * (u - 0.5)]
      f.p = V.mix(f.p, q, r)
      f.w = mixBones(upper, edge, smooth(0.633, 0.921, t))
    }
    return f
  }
  const stole = (u, t, pad = 0) => {
    let q
    if (t < 1) q = root(u, t, pad)
    else {
      q = root(u, 1, pad)
      const v = t - 1,
        h = s > 0 ? 0.484 : 0.451
      q.p[0] +=
        s *
        (0.006 * sin(v * 3) -
          0.033 * v +
          0.019 * sin(v * 5 - u * 2) * v +
          0.004 * sin(u * 14 - v * 4) * v)
      q.p[1] -= v * (h + 0.018 * sin(u * 4))
      q.p[2] += 0.024 * v + 0.034 * sin(v * 3.7) + 0.026 * (u - 0.5) * sin(v * 5)
      q.w = { [edge]: 1 }
    }
    q.ao = 0.923 + 0.115 * sin(u * 11 + 2 * t) + 0.032 * sin(24 * u - 3 * t)
    return q
  }
  g.sheet('silk stole', 'veil', upper, 14, 56, (u, t) => stole(u, t * 2), { flip: s > 0 })
  for (const u of [0, 0.956])
    g.sheet('stole edge', 'piping', upper, 2, 56, (v, t) => stole(u + 0.044 * v, 2 * t, 0.00095), {
      rate: 0.63,
      flip: s > 0,
    })
  for (const t of [1.933, 1.982])
    g.sheet('woven end', 'piping', upper, 14, 2, (u, v) => stole(u, t + 0.017 * v, 0.0011), {
      rate: 0.71,
      flip: s > 0,
    })
}
function shoes(g, m, s) {
  const { J, plain, patrol, woman } = m
  const thigh = s < 0 ? 14 : 18,
    shin = thigh + 1,
    foot = thigh + 2,
    toe = thigh + 3
  const [a, b, c, d] = J.slice(thigh, thigh + 4)
  if (!woman)
    g.ring('hose', plain ? 'hemp' : 'lining', thigh, 20, 20, (u, t) => {
      const v = lerp(0.1, clamp((m.hem + 0.098 - c[1]) / (b[1] - c[1]), 0.57, 1.22), t),
        q = v < 1 ? V.mix(c, b, v) : V.mix(b, a, v - 1)
      const r = 0.051 + 0.022 * t + 0.004 * sin(t * 46 + 2 * cos(u))
      return {
        p: [q[0] + r * sin(u), q[1], q[2] - r * cos(u)],
        w: mixBones(shin, thigh, smooth(0.78, 1.23, v)),
      }
    })
  const h = woman ? 0.121 : patrol ? 0.431 : plain ? 0.209 : 0.263
  const boot = (u, t) => {
    const [w, front, back] = loft(
      [
        [0, 0.046, 0.194, 0.068],
        [0.013, 0.049, 0.197, 0.071],
        [0.027, 0.05, 0.192, 0.072],
        [0.047, 0.048, 0.178, 0.067],
        [0.066, 0.043, 0.121, 0.055],
        [0.094, 0.041, 0.066, 0.049],
        [0.132, 0.042, 0.048, 0.047],
        [0.19, 0.047, 0.048, 0.047],
        [0.31, 0.055, 0.06, 0.056],
        [0.44, 0.059, 0.069, 0.057],
      ],
      t,
    )
    const r = t > 0.103 ? 0.0028 * sin(144 * t + cos(u * 2)) : 0
    const x = c[0] + (w + r) * sin(u) + s * 0.009 * max(0, cos(u))
    const toeLength = woman ? front * 0.89 : front
    const z = c[2] + (back - toeLength) * 0.5 - cos(u) * ((back + toeLength) * 0.5 + r)
    const y = t - 0.002 + 0.018 * smooth(0.142, 0.193, c[2] - z)
    return {
      p: [x, y, z],
      w:
        t > 0.08
          ? mixBones(foot, shin, smooth(0.08, 0.144, t))
          : mixBones(foot, toe, smooth(0.093, 0.151, c[2] - z)),
      ao: 0.87 + r * 28,
    }
  }
  g.ring('shoes', woman ? 'sash' : 'shoe', foot, 26, 22, (u, t) => boot(u, h * t))
  g.ring(
    'sole',
    plain ? 'straw' : 'ink',
    foot,
    26,
    5,
    (u, t) => {
      const q = boot(u, 0.019 * t)
      q.p[0] += 0.002 * sin(u)
      q.p[2] -= 0.002 * cos(u)
      return q
    },
    { rate: 0.74 },
  )
  g.ring(
    'underside',
    'ink',
    foot,
    26,
    2,
    (u, t) => {
      const q = boot(u, 0)
      q.p = V.mix(q.p, [c[0], -0.002, c[2]], t)
      return q
    },
    { rate: 0.43 },
  )
}

export function sew(g, era) {
  const m = pattern(g, era)
  tunic(g, m)
  for (const s of [-1, 1]) {
    sleeves(g, m, s)
    shoes(g, m, s)
  }
}
