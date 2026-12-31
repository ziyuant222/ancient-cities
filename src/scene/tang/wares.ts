import { Joinery, Surface as S, type XYZ } from './joinery'
import { randomSource } from '../geometry'
const wood = '#66442e',
  gilt = '#c6964c',
  iron = '#383329',
  rope = '#b69659'
const mustard = '#a9732d',
  celadon = '#729987',
  umber = '#5d3929',
  indigo = '#334d60',
  madder = '#9c3a27'
const wine = '#772924',
  saffron = '#de9a37',
  peony = '#cc6749',
  ivory = '#ecd6ac',
  sedge = '#85905e'
const textiles = [indigo, peony, mustard, sedge, madder, ivory, wine, saffron, celadon, '#614158']
const pottery = [indigo, celadon, umber, '#c5c0a1', '#9e5936', '#d9cdad', '#806644', '#653323']
const tau = 2 * Math.PI
type Profile = [number, number][]
const water: Profile = [
  [0, 0.128],
  [0.024, 0.136],
  [0.052, 0.124],
  [0.16, 0.18],
  [0.365, 0.23],
  [0.475, 0.219],
  [0.561, 0.147],
  [0.583, 0.103],
  [0.729, 0.093],
  [0.736, 0.128],
  [0.762, 0.129],
  [0.769, 0.094],
  [0.734, 0.078],
  [0.553, 0.084],
]
const wineJar: Profile = [
  [0, 0.104],
  [0.038, 0.127],
  [0.23, 0.189],
  [0.391, 0.196],
  [0.437, 0.18],
  [0.533, 0.074],
  [0.604, 0.068],
  [0.621, 0.082],
  [0.654, 0.083],
  [0.652, 0.063],
  [0.526, 0.052],
]
const bowl: Profile = [
  [0, 0.058],
  [0.023, 0.058],
  [0.036, 0.078],
  [0.053, 0.124],
  [0.117, 0.185],
  [0.151, 0.19],
  [0.154, 0.181],
  [0.128, 0.176],
  [0.077, 0.128],
  [0.045, 0.069],
  [0.043, 0],
]
const basin: Profile = [
  [0, 0.105],
  [0.015, 0.123],
  [0.046, 0.144],
  [0.216, 0.245],
  [0.289, 0.242],
  [0.29, 0.256],
  [0.317, 0.258],
  [0.321, 0.23],
  [0.299, 0.223],
  [0.222, 0.23],
  [0.064, 0.134],
  [0.048, 0],
]

function ribbon(
  b: Joinery,
  x: number,
  y: number,
  z: number,
  r: number,
  c: string,
  w = 0.014,
  s = S.Bamboo,
) {
  b.lathe(
    x,
    y,
    z,
    [
      [0, r - w * 0.6],
      [0.003, r],
      [w, r],
      [w + 0.003, r - w * 0.6],
    ],
    c,
    s,
    14,
  )
}

function jar(b: Joinery, x: number, y: number, z: number, i: number, k: number, handle = false) {
  const p = i % 3 === 0 ? water : i % 3 === 1 ? wineJar : basin,
    c = pottery[i % pottery.length]
  b.lathe(x, y, z, p, c, S.Ceramic, 17, k)
  if (i % 3 === 0) {
    for (const h of [0.419, 0.443, 0.474])
      ribbon(b, x, y + k * h, z, k * (h < 0.44 ? 0.229 : 0.224), gilt, 0.008, S.Ceramic)
    if (handle)
      for (const d of [-1, 1]) {
        b.grid(
          6,
          9,
          (u, v) => {
            const rad = 0.023 * Math.cos(tau * u)
            return [
              x + k * d * (0.113 + 0.106 * v + (0.107 + rad) * Math.sin(v * 3.32)),
              y + k * (0.69 - 0.302 * v + rad * Math.cos(v * 3.14)),
              z + k * Math.sin(u * tau) * 0.023,
            ]
          },
          c,
          S.Ceramic,
        )
      }
  } else if (i % 3 === 1) {
    b.lathe(
      x,
      y,
      z,
      [
        [0.61, 0.075],
        [0.65, 0.099],
        [0.66, 0.08],
        [0.66, 0],
      ],
      i % 2 ? madder : ivory,
      S.Linen,
      10,
      k,
    )
    ribbon(b, x, y + 0.62 * k, z, 0.094 * k, rope)
  }
}
function basket(b: Joinery, x: number, y: number, z: number, k: number, tall = false) {
  const h = tall ? 0.57 : 0.265
  b.lathe(
    x,
    y,
    z,
    [
      [0, 0.208],
      [h * 0.184, 0.264],
      [h * 0.76, 0.301],
      [h, 0.318],
      [h + 0.017, 0.301],
      [h, 0.294],
      [h * 0.72, 0.285],
      [0.041, 0.234],
      [0.033, 0],
    ],
    '#b5874b',
    S.Bamboo,
    20,
    k,
  )
  for (const [Y, r] of [
    [h, 0.326],
    [h * 0.784, 0.311],
    [h * 0.21, 0.274],
  ])
    ribbon(b, x, y + Y * k, z, k * r, '#7e542d', 0.022)
  for (let i = 0; i < 13; i++) {
    const t = (i * tau) / 13
    const p = (r: number, H: number): XYZ => [
      x + k * r * Math.cos(t),
      y + k * H,
      z + k * r * Math.sin(t),
    ]
    b.beam(p(0.264, h * 0.171), p(0.327, h), 0.012, rope, S.Bamboo)
  }
  return y + h * k
}
function fruit(b: Joinery, x: number, y: number, z: number, k: number, type: number) {
  const top = basket(b, x, y, z, k),
    rand = randomSource(type * 25 + 732)
  const c = ['#cc6c22', '#90804e', '#b63f22', '#b39149', '#763d4f', '#b48960'][type % 6]
  for (let q = 0; q < 27; q++) {
    const dist = Math.sqrt(q / 27) * 0.258,
      r = dist * k,
      a = q * 2.39
    const X = x + Math.cos(a) * r,
      Z = z + Math.sin(a) * r
    const sz = (rand() * 0.04 + 0.085) * k
    const Y = top + k * (0.13 - 0.456 * dist + 0.039 * rand())
    b.lathe(
      X,
      Y,
      Z,
      [
        [-0.48, 0.13],
        [-0.29, 0.4],
        [0.1, 0.49],
        [0.39, 0.31],
        [0.458, 0],
      ],
      q % 5 ? c : mustard,
      S.Ceramic,
      6,
      sz,
    )
    if (q % 3 === 0)
      b.beam([X, Y + sz * 0.371, Z], [X + sz * 0.106, Y + sz * 0.691, Z], 0.007, umber)
  }
}
function bundle(b: Joinery, x: number, y: number, z: number, r: number, c: string) {
  b.lathe(
    x,
    y,
    z,
    [
      [0, 0.21],
      [0.047, 0.29],
      [0.25, 0.307],
      [0.379, 0.26],
      [0.48, 0.107],
      [0.506, 0.053],
      [0.57, 0.089],
      [0.559, 0.09],
      [0.523, 0.032],
    ],
    c,
    S.Linen,
    10,
    r,
  )
  ribbon(b, x, y + 0.499 * r, z, 0.069 * r, rope, 0.024)
}
function bolt(b: Joinery, x: number, y: number, z: number, i: number, k = 1) {
  const c = textiles[i % textiles.length]
  b.grid(
    14,
    6,
    (u, v) => [
      x + k * Math.cos(u * tau) * 0.092,
      y + k * Math.sin(u * tau) * 0.096,
      z + k * (v - 0.5) * 0.78,
    ],
    c,
    i % 3 ? S.Linen : S.Brocade,
  )
  b.grid(
    14,
    3,
    (u, v) => [
      x + k * Math.cos(u * tau) * (0.091 - 0.08 * v),
      y + k * Math.sin(u * tau) * (0.095 - 0.08 * v),
      z + k * 0.391,
    ],
    ivory,
    S.Linen,
  )
  for (const d of [-1, 1])
    b.grid(
      12,
      1,
      (u, v) => [
        x + k * Math.cos(u * tau) * 0.096,
        y + k * Math.sin(u * tau) * 0.099,
        z + k * ((v - 0.5) * 0.041 + d * 0.271),
      ],
      i % 2 ? gilt : rope,
      S.Linen,
    )
}
export function counter(b: Joinery) {
  for (const s of [-1, 1]) {
    for (const j of [-1, 1]) {
      b.box(1.56 * s, 0.423, 0.355 * j, 0.121, 0.84, 0.129, wood)
      b.beam([1.56 * s, 0.35, j * 0.357], [1.183 * s, 0.817, j * 0.357], 0.073, wood)
    }
    b.box(0, 0.73, s * 0.346, 3.33, 0.127, 0.082, '#78462b')
    b.box(1.562 * s, 0.559, 0, 0.085, 0.074, 0.861, wood)
  }
  for (let i = 0; i < 5; i++)
    b.box(0.017 * Math.sin(i), 0.839, (i - 2) * 0.19, 3.508, 0.071, 0.187, '#875f3f', S.Wood)
  b.box(0, 0.26, 0, 3.24, 0.13, 0.087, '#67452c')
}

// An open tea cauldron on a three-footed brazier. The white ceramic
// funerary set documents the form; the working implement is dark iron.
function tea(b: Joinery, base: number) {
  const x = 0.685,
    z = 0.032
  b.box(x, base + 0.048, z, 0.844, 0.091, 0.784, '#6e6051', S.Stone)
  for (let i = 0; i < 3; i++) {
    const a = (tau / 3) * i + Math.PI * 0.5,
      u = Math.sin(a),
      v = Math.cos(a)
    b.beam(
      [x + 0.241 * u, base + 0.095, z + 0.241 * v],
      [x + 0.171 * u, base + 0.234, z + 0.171 * v],
      0.042,
      iron,
      S.Brass,
      true,
    )
    b.beam(
      [x + 0.221 * u, base + 0.359, z + 0.221 * v],
      [x + 0.182 * u, base + 0.455, z + 0.182 * v],
      0.036,
      iron,
      S.Brass,
      true,
    )
  }
  b.lathe(
    x,
    base,
    z,
    [
      [0.159, 0.102],
      [0.163, 0.174],
      [0.189, 0.194],
      [0.35, 0.229],
      [0.375, 0.242],
      [0.389, 0.229],
      [0.385, 0.21],
      [0.241, 0.18],
      [0.224, 0.033],
    ],
    '#503e31',
    S.Brass,
    32,
  )
  for (const y of [0.188, 0.28, 0.351])
    ribbon(b, x, base + y, z, 0.196 + (y - 0.188) * 0.231, '#a47e53', 0.009, S.Brass)
  for (let i = 0; i < 11; i++) {
    const a = (i * tau) / 11
    b.box(
      x + Math.sin(a) * 0.216,
      base + 0.319,
      z + Math.cos(a) * 0.216,
      0.038,
      0.044,
      0.008,
      '#211713',
      S.Brass,
      a,
    )
  }
  for (let i = 0; i < 9; i++)
    b.ball(
      x + 0.168 * Math.cos(i * 2.4),
      base + 0.373,
      z + 0.173 * Math.sin(i * 2.4),
      0.086,
      0.046,
      0.067,
      i % 3 ? '#502919' : '#bc4b18',
      S.Brass,
    )
  b.lathe(
    x,
    base,
    z,
    [
      [0.367, 0],
      [0.385, 0.118],
      [0.461, 0.193],
      [0.536, 0.224],
      [0.548, 0.261],
      [0.567, 0.262],
      [0.574, 0.219],
      [0.523, 0.208],
      [0.437, 0.14],
    ],
    iron,
    S.Brass,
    32,
  )
  b.post(x, base + 0.543, z, 0.43, 0.006, '#68462b', S.Ceramic)
  for (const sign of [-1, 1]) {
    b.grid(
      6,
      14,
      (u, v) => [
        x + sign * (0.23 + (0.116 + 0.016 * Math.cos(u * tau)) * Math.sin(v * Math.PI)),
        base + 0.534 + 0.043 * Math.sin(v * Math.PI) + 0.015 * Math.sin(tau * u),
        z + (0.111 + 0.014 * Math.cos(tau * u)) * Math.cos(Math.PI * v),
      ],
      iron,
      S.Brass,
    )
  }
  for (let j = 0; j < 3; j++)
    for (let i = 1; i <= 4; i++) {
      const x0 = -1.637 + i * 0.382,
        y0 = base + 0.022 + j * 0.038
      b.lathe(x0, y0, 0.23, bowl, j % 2 ? '#a6b295' : '#b6bfa6', S.Ceramic, 19, 0.743)
    }
  for (let i = 0; i < 5; i++) {
    b.lathe(
      -1.264,
      base + 0.019 + i * 0.041,
      -0.174,
      [
        [0, 0.164],
        [0.004, 0.173],
        [0.031, 0.171],
        [0.036, 0.16],
        [0.038, 0],
      ],
      i % 2 ? '#474022' : '#615232',
      S.Bamboo,
      21,
    )
  }
  jar(b, -0.731, base + 0.032, -0.185, 3, 0.64, true)
  b.lathe(-0.094, base + 0.021, -0.191, basin, '#b7ac8a', S.Stone, 18, 0.832)
  b.beam(
    [-0.061, base + 0.131, -0.187],
    [0.158, base + 0.401, -0.168],
    0.071,
    '#bcaa8a',
    S.Stone,
    true,
  )
  for (const offset of [-0.012, 0.012])
    b.beam(
      [1.344, base + 0.01, -0.226 + offset],
      [1.494, base + 0.012, 0.241 + offset],
      0.017,
      rope,
      S.Bamboo,
      true,
    )
}
export function goods(b: Joinery, kind: number) {
  const base = 0.875,
    rand = randomSource(195 + kind)
  const banner = textiles[(kind * 3 + 2) % textiles.length]
  if (kind !== 0) {
    b.grid(
      21,
      4,
      (u, v) => [
        (u - 0.5) * 1.43 - 0.783,
        base + 0.009 - 0.622 * v,
        0.483 + 0.023 * Math.sin(32 * u + v) * v,
      ],
      banner,
      S.Brocade,
    )
    b.box(-0.788, base + 0.006, 0, 1.434, 0.012, 0.962, banner, S.Linen)
    b.box(-0.788, 0.381, 0.512, 1.44, 0.024, 0.021, gilt, S.Linen)
  }
  if (kind === 5) tea(b, base)
  else if (kind === 0) {
    for (let i = 0; i < 5; i++)
      fruit(b, (i - 2) * 0.676, base, -0.056 + rand() * 0.138, 0.88 + 0.16 * rand(), i + kind)
    for (let i = 0; i < 3; i++)
      bundle(b, 0.697 * (i - 1), 0.102, 0.11, i ? 0.82 : 1.13, i ? rope : ivory)
  } else if (kind === 1 || kind === 6) {
    for (let j = 0; j < 3; j++)
      for (let i = 0; i < 8 - j * 2; i++)
        bolt(b, 0.117 + (i + 0.5 * j) * 0.197, 0.983 + 0.19 * j, 0.032, 2 * i + 7 * j + kind)
    for (let i = 0; i < 9; i++)
      b.box(
        -0.84 + rand() * 0.066,
        0.944 + i * 0.104,
        0.024,
        1.104,
        0.103,
        0.742,
        textiles[i],
        S.Brocade,
        rand() * 0.1,
      )
    bundle(b, 1.18, 0.08, -0.217, 1.19, mustard)
  } else if (kind === 2 || kind === 7) {
    for (let i = 0; i < 7; i++) {
      // Tall vessels at the ends. Low dishes leave room for a pair of
      // matching cups and for hands to reach across the counter.
      const height = Math.abs(i - 3) === 3 ? 0.89 : Math.abs(i - 3) === 2 ? 0.51 : 0.335
      jar(
        b,
        (i - 3) * 0.474,
        base + 0.016,
        -0.173,
        i + 2 * kind,
        height * (0.94 + 0.11 * rand()),
        true,
      )
      for (let j = 0; j < (i === 3 ? 1 : (i % 4) + 1); j++)
        b.lathe(
          (i - 3) * 0.48,
          base + 0.018 + 0.047 * j,
          0.253,
          bowl,
          i === 3 || i === 4 ? celadon : pottery[(i + j) % pottery.length],
          S.Ceramic,
          28,
          i === 3 || i === 4 ? 0.468 : 0.7,
        )
    }
    for (let i = 0; i < 4; i++) jar(b, (i - 1.5) * 0.61, 0.08, 0.097, 1, 0.94)
  } else if (kind === 3) {
    for (let i = 0; i < 4; i++) {
      const x = (i - 1.5) * 0.774,
        top = basket(b, x, base, 0, 1.09)
      for (let j = 0; j < 5; j++) {
        const X = x + Math.sin(j * 1.21) * 0.169,
          Z = Math.cos(j * 1.21) * 0.162
        b.lathe(
          X,
          top - 0.082 + j * 0.025,
          Z,
          [
            [0, 0],
            [0.013, 0.116],
            [0.062, 0.122],
            [0.106, 0.089],
            [0.11, 0.024],
          ],
          '#d6a25f',
          S.Bamboo,
          12,
        )
      }
    }
    for (let j = 0; j < 2; j++) basket(b, 0.881 - j * 1.82, 0.094, 0.044, 0.89, true)
  } else {
    for (let i = 0; i < 5; i++) {
      const x = (i - 2) * 0.666
      basket(b, x, base + 0.019, 0.034, 0.93)
      b.lathe(
        x,
        base + 0.18,
        0.034,
        [
          [0, 0.271],
          [0.099, 0.263],
          [0.172, 0.131],
          [0.197, 0.026],
        ],
        ['#6e4424', '#aa5422', straw, '#716233', '#cca45c'][i],
        S.Bamboo,
        16,
      )
    }
    for (let j = 0; j < 4; j++) basket(b, 0.933 - j * 0.604, 0.091, -0.03, 0.886, true)
  }
}
const straw = '#c3965d'
export function apron(b: Joinery, kind: number) {
  if (kind === 0 || kind === 2) {
    jar(b, 0.09, 0.082, 0.053, 3, 1.4, true)
    jar(b, 0.47, 0.082, 0.392, 1, 0.91)
    jar(b, -0.365, 0.082, 0.324, 4, 0.84)
  } else if (kind === 1) {
    fruit(b, 0, 0.08, 0.215, 1.4, 3)
    fruit(b, 0.46, 0.08, -0.387, 1.04, 2)
  } else {
    bundle(b, 0.18, 0.08, -0.141, 1.41, rope)
    bundle(b, -0.251, 0.08, 0.393, 1.14, '#aa8964')
  }
}
export function shelf(b: Joinery, i: number) {
  for (const d of [-1, 1]) b.box(1.315 * d, 1.542, 0, 0.089, 2.13, 0.367, wood)
  for (let j = 0; j < 3; j++) {
    const y = 0.732 + 0.673 * j
    b.box(0, y, 0, 2.68, 0.057, 0.43, wood)
    for (let n = 0; n < 6; n++) {
      if (i === 1)
        for (let k = 0; k < 4; k++)
          b.box(
            (n - 2.5) * 0.407,
            y + 0.088 + 0.107 * k,
            0,
            0.378,
            0.106,
            0.412,
            textiles[(j + n + k) % 9],
            S.Linen,
            0.039 * k,
          )
      else jar(b, (n - 2.5) * 0.42, y + 0.032, 0, (i + j + n) % 6, 0.614 + n * 0.043)
    }
  }
}
export function wheel(b: Joinery) {
  const hoop = (r: number, w: number, d: number, c: string, s: S) => {
    const point = (a: number, rr: number, dir: number): XYZ => [
      dir * d * 0.5,
      Math.cos(a * tau) * rr,
      Math.sin(a * tau) * rr,
    ]
    for (const side of [-1, 1]) {
      b.grid(32, 1, (u, v) => point(u, r - v * w, side), c, s)
      b.grid(32, 1, (u, v) => point(u, side === 1 ? r : r - w, 2 * v - 1), c, s)
    }
  }
  hoop(0.61, 0.084, 0.073, wood, S.Wood)
  hoop(0.619, 0.012, 0.078, iron, S.Brass)
  for (let i = 0; i < 15; i++) {
    const t = (i * tau) / 15
    b.beam([0, 0, 0], [0, 0.542 * Math.cos(t), 0.542 * Math.sin(t)], 0.036, '#8c5c31', S.Wood, true)
  }
  b.beam([-0.128, 0, 0], [0.128, 0, 0], 0.24, wood, S.Wood, true)
  b.beam([-0.144, 0, 0], [0.144, 0, 0], 0.136, iron, S.Brass, true)
}

export function cart(b: Joinery, packed: boolean) {
  for (let j = 0; j < 8; j++) b.box((j - 3.5) * 0.144, 0.793, 0, 0.144, 0.076, 2.003, '#93643b')
  b.beam([-0.808, 0.701, 0], [0.808, 0.701, 0], 0.18, iron, S.Wood, true)
  for (const side of [-1, 1]) {
    b.box(0.373 * side, 0.679, 0.992, 0.092, 0.127, 4.324, wood)
    b.beam([0.374 * side, 0.683, 2.62], [0.374 * side, 0.082, 2.94], 0.082, wood)
    for (let x = 0; x < 4; x++)
      b.box(0.573 * side, 1.079, (x - 1.5) * 0.61, 0.052, 0.59, 0.062, '#513523')
    for (let i = 0; i < 3; i++) {
      b.box(side * 0.567, 0.913 + 0.172 * i, 0, 0.056, 0.109, 2.07, '#815437')
      b.box(0, 0.911 + 0.173 * i, side * 0.973, 1.13, 0.119, 0.044, '#785031')
    }
  }
  if (packed) {
    for (let j = 0; j < 3; j++)
      for (let i = 0; i < 2; i++) {
        bundle(b, (i - 0.5) * 0.546, 0.83, (j - 1) * 0.654, 1.035, rope)
        if (j !== 2)
          bundle(b, (i - 0.5) * 0.516, 1.274, (j - 1) * 0.65, 0.923, j === 0 ? ivory : straw)
        b.beam(
          [-0.639, 0.721, j * 0.666 - 0.674],
          [-0.411, 1.616, j * 0.666 - 0.674],
          0.032,
          rope,
          S.Bamboo,
          true,
        )
        b.beam(
          [-0.411, 1.616, j * 0.666 - 0.674],
          [0.648, 1.218, j * 0.666 - 0.674],
          0.032,
          rope,
          S.Bamboo,
          true,
        )
      }
  } else for (let i = 0; i < 5; i++) bolt(b, 0, 1.282 + (i % 2) * 0.202, (i - 2) * 0.367, i, 1.18)
}
