import { ridgeEnd, lotusEnd } from './ceramic'
import type { Pen } from '../pen'
import type { Site, Point } from '../../types'
import { tree } from '../life'
import { Fixtures } from './fixtures'
import { randomSource } from '../geometry'
import { bracket, eaves } from './buildings'
import { Joinery, Surface as S, type XYZ } from './joinery'
import { mountCraft } from './monument'

const red = '#893621',
  beam = '#652b1d',
  indigo = '#324f4e',
  sand = '#988570',
  coal = '#51453a'
const pi = Math.PI,
  tau = Math.PI * 2
// Joined stone foot, timber uprights and slotted rail. The archaeological
// evidence supports an openwork balustrade, not a specific sculptural pattern.
function rail(
  b: Joinery,
  x: number,
  z: number,
  len: number,
  t: number,
  deck: number,
  stone: boolean,
) {
  const s = Math.sin(t),
    c = Math.cos(t)
  const hue = stone ? '#867f71' : red
  const step = (x0: number, y: number): XYZ => [x + x0 * c, deck + y, z - s * x0]
  const m = Math.round(len / 1.73)
  for (let j = 0; j <= m; j++) {
    const at = (j / m - 0.5) * len
    const [X, Y, Z] = step(at, 0.476)
    b.post(X, Y, Z, 0.119, 0.967, hue, stone ? S.Stone : S.Wood)
    b.lathe(
      X,
      Y + 0.446,
      Z,
      [
        [0, 0.078],
        [0.057, 0.077],
        [0.067, 0.049],
        [0.106, 0.062],
        [0.174, 0.014],
      ],
      hue,
      S.Stone,
      9,
    )
    if (j === m) continue
    for (const u of [-1, 1])
      b.beam(
        step(at + len / (2 * m), 0.193),
        step(at + ((1 + u * 0.938) * len) / (2 * m), 0.642),
        0.055,
        hue,
        stone ? S.Stone : S.Wood,
      )
  }
  for (const y of [0.181, 0.674, 0.833])
    b.beam(step(-len / 2, y), step(len / 2, y), 0.092, hue, stone ? S.Stone : S.Wood)
}
function render(p: Pen, f: Site, b: Joinery, range: number) {
  mountCraft(p, f.id, '水榭', b, range)
}
export function waterside(p: Pen, f: Site) {
  const imperial = f.id === 'taiye',
    deck = imperial ? 0.848 : 0.551
  const large = new Joinery(),
    join = new Joinery(),
    b = large
  const mark = (x: number, z: number, w: number, d: number, h: number) => {
    const [u, y, v] = p.world(x, 0, z),
      k = p.base.s
    const a = Math.abs(Math.cos(p.base.a)),
      c = Math.abs(Math.sin(p.base.a))
    const dx = (w * a + d * c) * k * 0.5,
      dz = (w * c + d * a) * k * 0.5
    p.skyline.raise(u - dx, v - dz, u + dx, v + dz, y + h * k)
  }
  const red1 = imperial ? red : '#71432a'
  const floor = imperial ? S.Plank : S.Brick
  const flagstone = imperial ? '#79614a' : '#796a5d'
  b.box(0, deck - 0.17, 0, 16, 0.331, 12.84, flagstone, floor)
  if (!imperial) b.box(0, deck * 0.46, 0, 15.86, deck, 12.7, sand, S.Stone)
  p.terrace(16, 12.84, deck)
  for (const side of [-1, 1]) {
    for (const x of [-6.16, -2.19, 2.19, 6.16]) {
      const z = side * 4.13
      b.post(x, deck + 2.477, z, 0.456, 5.37, red1)
      if (imperial) b.post(x, 0.18, z, 0.51, 1.3, coal)
      b.lathe(
        x,
        deck,
        z,
        [
          [0, 0.468],
          [0.167, 0.458],
          [0.191, 0.336],
          [0.293, 0.254],
        ],
        sand,
        S.Stone,
        16,
      )
      join.box(x, deck + 0.086, z, 0.731, 0.163, 0.731, sand, S.Stone)
      bracket(join, x, deck + 4.784, z, 1.232, beam, side)
      join.box(x, deck + 5.162, z, 0.328, 0.231, 2.867, indigo)
      p.block(x, z, 0.456, 0.456)
    }
    const z = side * 4.13
    b.box(0, deck + 4.664, z, 12.687, 0.418, 0.356, red1)
    b.box(0, deck + 5.699, side * 5.06, 15.01, 0.326, 0.323, beam)
    join.box(0, deck + 4.441, z, 12.664, 0.093, 0.39, indigo)
    join.box(0, deck + 4.35, z, 12.646, 0.068, 0.319, '#976644')
    for (const dir of [-1, 1]) {
      rail(join, dir * 5.178, side * 6.187, 5.358, 0, deck, imperial)
      p.block(dir * 5.178, side * 6.187, 5.358, 0.1)
      rail(join, dir * 7.86, side * 4.366, 3.761, Math.PI / 2, deck, imperial)
      p.block(dir * 7.86, side * 4.366, 0.1, 3.761)
    }
    b.box(side * 6.16, deck + 4.667, 0, 0.41, 0.44, 8.69, red1)
    b.box(side * 6.16, deck + 5.49, 0, 0.35, 0.386, 10.67, beam)
    for (let i = 0; i < 3; i++) {
      b.box(
        side * (6.265 + 0.369 * i),
        deck - 0.131 * i - 0.089,
        0,
        0.427,
        0.163,
        4.89,
        flagstone,
        floor,
        Math.PI / 2,
      )
    }
  }
  // The open roof has a timber soffit and a grid of purlins seen from the floor.
  for (let i = -3; i <= 3; i++) {
    b.box(0, deck + 5.73 - Math.abs(i) * 0.051, i * 1.154, 13.68, 0.231, 0.228, beam)
  }
  b.box(0, deck + 5.836, 0, 14.78, 0.193, 10.662, '#4f281d', S.Plank)
  for (let i = -24; i <= 24; i++) {
    const x = i * 0.299
    for (const dir of [-1, 1])
      join.beam([x, deck + 6.414, 4.68 * dir], [x, deck + 5.784, 7.356 * dir], 0.139, red1)
  }
  for (const x of [-6.16, -2.19, 2.19, 6.16]) {
    b.box(x, deck + 5.268, 0, 0.336, 0.406, 10.673, beam)
    join.box(x, deck + 5.076, 0, 0.38, 0.058, 9.541, indigo)
  }
  eaves(large, 18.623, 14.95, deck + 5.89, 3.678, 0.594, 1, beam)
  if (imperial && p.textures) {
    const ends = new Joinery()
    for (const dir of [-1, 1]) {
      ridgeEnd(large, dir, dir * 3.771, deck + 9.566, 1.239, '#514e46')
      for (let j = 0; j < 66; j++) {
        const t = (j + 0.5) / 66 - 0.5
        lotusEnd(ends, t * 18.623, deck + 5.923 + 0.327 * (2 * t) ** 4, dir * 7.489, dir)
      }
    }
    mountCraft(p, f.id, '莲花瓦当', ends, 57)
  }
  // Separate the silhouette from the close tile rows; nothing depends on a
  // photograph or a painted billboard.
  for (const dir of [-1, 1]) {
    for (let j = 0; j < 66; j++) {
      const u = (j + 0.5) / 66
      join.grid(
        5,
        10,
        (q, v) => {
          const end = (u - 0.5) * 2
          const y =
            deck +
            5.89 +
            3.678 * v * (0.725 + 0.275 * v) +
            0.327 * Math.pow(Math.abs(end), 4) * (1 - v)
          return [
            (18.623 * (u - 0.5) + 0.079 * Math.cos(q * Math.PI)) * (1 - 0.594 * v),
            y + 0.087 * Math.sin(q * Math.PI) + 0.011,
            dir * 7.475 * (1 - v),
          ]
        },
        '#474644',
        S.Pantile,
      )
    }
  }
  for (let i = 0; i < 4; i++) {
    const y = deck * (1 - (i + 1) / 5)
    b.box(
      0,
      y * 0.5 + (imperial ? 0 : 0.017),
      -(6.59 + 0.44 * i),
      4.98,
      y + 0.064,
      0.512,
      sand,
      S.Stone,
    )
  }
  for (let i = 0; i < 4; i++)
    p.at(0, 0, -6.59 - 0.44 * i, 0, 1, () =>
      p.terrace(4.98, 0.512, deck * (1 - (i + 1) / 5) + 0.043),
    )
  mark(0, 0, 18.58, 15, deck + 10)
  if (imperial) {
    // The court faces north. Positive local Z looks over water. An axial
    // opening connects the shore to two gently angled wings on pilings.
    rail(join, 0, 6.189, 5.018, 0, deck, true)
    p.block(0, 6.189, 5, 0.1)
  }
  render(p, f, large, 2400)
  render(p, f, join, 191)
}
function gallery(p: Pen, f: Site, x: number, z: number, X: number, Z: number, turn = 0) {
  const d = Math.hypot(X - x, Z - z),
    angle = Math.atan2(z - Z, X - x)
  const n = Math.max(1, Math.round(d / 4.53)),
    span = d / n
  const y = p.ground.elevation(f.at[0], f.at[1])
  // Retain an unbroken walkway and handrails through every turn.
  p.at((x + X) * 0.5, y, (z + Z) * 0.5, angle, 1, () => {
    const b = new Joinery(),
      deck = 0.848
    b.box(0, deck - 0.152, 0, d + 0.829, 0.291, 4.56, '#6e5339', S.Plank)
    p.terrace(d + 0.85, 4.53, deck)
    eaves(b, d + 0.78, 6.131, 4.981, 1.65, 0.01, 1, red)
    for (const k of [-1, 1]) {
      const v = k * 1.916
      b.box(0, 4.379, v, d + 0.47, 0.293, 0.27, red)
      b.box(0, 4.811, v, d + 0.681, 0.124, 0.331, indigo)
      b.box(0, deck - 0.249, v, d + 0.432, 0.377, 0.246, coal)
      // At the two right-angle returns, terminate the inside handrail and
      // its collision at the *edge* of the landing, not on its centreline.
      const returning = X === x
      const cut = turn === k ? 2.918 : 0
      const offset = (returning ? 1 : -1) * cut * 0.5
      rail(b, offset, k * 2.17, d - cut, 0, deck, true)
      p.block(offset, k * 2.17, d - cut, 0.153)
      for (let i = 0; i < n; i++) {
        const u = i * span - d / 2
        if (!i && returning && cut) continue
        b.post(u, 2.294, v, 0.298, 5.288, red)
        b.lathe(
          u,
          0.076,
          v,
          [
            [0, 0.24],
            [0.173, 0.236],
            [0.31, 0.201],
            [0.734, 0.21],
          ],
          coal,
          S.Wood,
          9,
        )
        b.box(u, deck + 0.079, v, 0.55, 0.167, 0.54, sand, S.Stone)
        b.box(u, 4.538, v, 0.233, 0.218, 1.094, red)
        b.box(u, 4.672, v + k * 0.522, 0.769, 0.162, 0.2, beam)
        b.box(u, 4.79, 0, 0.216, 0.253, 5.5, red)
        p.block(u, v, 0.33, 0.33)
      }
    }
    p.skyline.raise(
      Math.min(x, X) - 3.2,
      Math.min(z, Z) - 3.2,
      Math.max(x, X) + 3.2,
      Math.max(z, Z) + 3.2,
      y + 7.088,
    )
    render(p, f, b, 1097)
  })
}
export function shoreGallery(p: Pen) {
  const f = p.city.sites.find((s) => s.id === 'taiye' && s.kind === 'pavilion')
  if (!f || f.at[0] !== 2115 || f.at[1] !== -4654 || f.angle !== 180 || (f.size ?? 1) !== 1) return
  const legs: Point[][] = [
    [
      [2107, -4654],
      [2087, -4654],
      [2063, -4657],
      [2035, -4664],
      [2011, -4671],
      [1985, -4678],
      [1962, -4683],
    ],
    [
      [2123, -4654],
      [2144, -4660],
      [2167, -4668],
      [2188, -4675],
      [2214, -4681],
      [2241, -4689],
      [2265, -4696],
    ],
  ]
  for (const parts of legs) {
    const dir = Math.sign(parts[0][0] - f.at[0])
    for (let j = 1; j < parts.length; j++)
      gallery(p, f, ...parts[j - 1], ...parts[j], j === parts.length - 1 ? dir : 0)
    const [X, Z] = parts[parts.length - 1]
    gallery(p, f, X, Z, X, Z + 16, dir)
  }
}
function lotus(b: Joinery, index: number) {
  const r = randomSource(18105 + index)
  const color = ['#667544', '#527243', '#586731', '#738748', '#496a47']
  for (let i = 0; i < 8; i++) {
    const a = i * 2.4,
      radius = 0.17 + r() * 0.249
    const x = 0.84 * Math.sin(a) * Math.sqrt(i / 8),
      z = 0.84 * Math.cos(a) * Math.sqrt(i / 8)
    const h = 0.024 + r() ** 2 * 0.291
    const curl = r() * 0.094,
      tilt = 0.07 * r()
    const at = (u: number, v: number, delta = 0): XYZ => {
      const t = a + u * tau,
        ripple = 0.014 * Math.cos(9 * t) + 0.012 * Math.sin(5 * t)
      const R = radius * v * (1 + ripple)
      return [
        x + Math.sin(t) * R,
        h + Math.sin(t) * tilt * v + v * v * (curl + ripple) + delta,
        z + Math.cos(t) * R,
      ]
    }
    b.beam([x, -0.056, z], [x, h, z], 0.012, '#60813c', S.Bamboo, true)
    b.grid(
      27,
      4,
      (u, v) => at(u, v),
      color[i % 5],
      S.Linen,
      (u, v) => 0.718 + 0.286 * v + 0.151 * Math.sin(tau * u * 11),
    )
    if (i % 4 === 0)
      for (let n = 0; n < 12; n++) {
        const q = n / 12
        b.grid(1, 4, (u, v) => at(q + u * 0.003, v * 0.923, 0.003), '#8b9b5e', S.Linen)
      }
  }
  if (index % 3 !== 1) return
  const y = 0.412
  b.beam([0, -0.086, 0], [0.068, y, 0.021], 0.012, '#687a39', S.Bamboo, true)
  for (let i = 0; i < 18; i++) {
    const a = i * 2.3996
    b.grid(
      5,
      6,
      (u, v) => {
        const R = 0.02 + (0.124 - i * 0.0049) * v,
          side = (u - 0.5) * 0.096 * Math.sin(v * pi)
        return [
          0.068 + Math.sin(a) * R + Math.cos(a) * side,
          y + v * (0.033 + i * 0.006) + v * v * 0.023 + 0.018 * (u - 0.5) ** 2,
          0.021 + Math.cos(a) * R - Math.sin(a) * side,
        ]
      },
      i % 2 ? '#d58279' : '#efd1bf',
      S.Linen,
      (u, v) => 0.671 + 0.329 * v,
    )
  }
  b.ball(0.068, y + 0.037, 0.021, 0.071, 0.048, 0.071, '#d9a347', S.Bamboo)
}

export function pondPlants(p: Pen) {
  const rng = randomSource(72021)
  const lot = new Fixtures(p, '')
  for (const lake of p.ground.plan.lakes) {
    if (!lake.length || lake[0][1] < 4000) continue
    for (let j = 0; j < lake.length; j++) {
      const [x, z] = lake[j],
        [X, Z] = lake[(j + 1) % lake.length]
      const len = Math.hypot(X - x, Z - z)
      if (len < 0.1) continue
      const nx = (z - Z) / len,
        nz = (X - x) / len
      for (let i = 0; i < len; i += 5.4 + rng() * 12) {
        const px = x + i * nz,
          pz = z - i * nx
        const k = 4 + rng() * 3.74
        const u = px - nx * k,
          v = pz - nz * k
        if (
          !p.ground.wet(u, v) &&
          p.ground.height(u, v) !== null &&
          Math.hypot(u - 4216, v - 4666) > 14 &&
          rng() > 0.173
        ) {
          tree(p, u, v, 6.7 + rng() * 7.931, 'willow', p.ground.elevation(u, v))
        }
        if (!p.textures || rng() < 0.466) continue
        const off = 1.241 + rng() * 6
        for (let j = 0; j < 13; j++) {
          const d = off + (rng() - 0.5) * 5.73
          const step = (rng() - 0.5) * 11.423
          const x = px + nx * d + nz * step,
            z = pz + nz * d - nx * step
          if (!p.ground.wet(x, z)) continue
          const kind = Math.floor(rng() * 7)
          lot.stamp(
            '荷' + kind,
            { x, y: p.ground.elevation(x, z) + 0.154, z, a: rng() * tau },
            (b) => lotus(b, kind),
            82,
            0.746 + rng() * 0.52,
          )
        }
      }
    }
  }
  if (p.textures) lot.finish()
}
