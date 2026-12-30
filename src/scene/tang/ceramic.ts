import { Joinery, Surface as S, type XYZ } from './joinery'
import { mountCraft } from './monument'
import { through } from './sections'
import type { Pen } from '../pen'

const pi = Math.PI
// Section of a Tang ridge end. The profile and fluted outer edge are
// interpreted from surviving pieces. Scale and exact fixing are inferred.
const shoulder = through([
  [0, -0.358, 0.397, 0.216],
  [0.124, -0.369, 0.378, 0.211],
  [0.313, -0.387, 0.351, 0.199],
  [0.396, -0.276, 0.33, 0.186],
  [0.499, -0.198, 0.313, 0.169],
  [0.618, -0.144, 0.295, 0.153],
  [0.739, -0.158, 0.269, 0.138],
  [0.821, -0.232, 0.215, 0.12],
  [0.869, -0.304, 0.17, 0.101],
  [0.901, -0.393, 0.119, 0.079],
  [0.941, -0.313, 0.045, 0.063],
  [0.975, -0.184, -0.038, 0.03],
  [0.994, -0.112, -0.107, 0.005],
])
export function ridgeEnd(b: Joinery, side: number, x: number, y: number, h: number, tint: string) {
  const surface = (u: number, v: number, facing: number, thick = 0): XYZ => {
    const [H, l, r, w] = shoulder(v)
    const border = 0.761 + 0.056 * v
    const rib = (1 - Math.cos(pi * 2 * 30 * v)) * 0.5
    const edge = u > border ? 0.012 + rib * 0.021 : 0
    const returnLip = v < 0.16 ? 0 : 0.012 * Math.exp(-((u - 0.061) ** 2) * 562)
    return [
      x + side * h * (l + (r - l) * u),
      y + h * (H + 0.004 * (0.5 - u)),
      facing *
        h *
        (w + 0.01 * Math.sin(pi * u) + thick + (edge + returnLip) * Math.min(1, 12 * (1 - v))),
    ]
  }
  for (const f of [-1, 1]) {
    b.grid(
      12,
      120,
      (u, v) => surface(u, v, f),
      tint,
      S.Stone,
      (u, v) =>
        0.909 +
        0.053 * Math.sin(v * pi) +
        0.053 * Math.sin(u * 9) +
        (u > 0.77 ? 0.081 * Math.sin(60 * pi * v) : 0),
    )
    // Two subtle raised bands below the curl and along the fluted strip.
    for (const k of [0.081, 0.759])
      b.grid(
        4,
        36,
        (u, v) => surface(k + 0.048 * u, v * 0.946, f, 0.005 + 0.014 * Math.sin(u * pi)),
        tint,
        S.Stone,
      )
  }
  for (const k of [0, 1])
    b.grid(
      4,
      120,
      (u, v) => {
        const [x, y, z] = surface(k, v, 1)
        return [x + side * (k - 0.5) * h * 0.032 * Math.sin(u * pi) * (1 - v), y, z * (1 - 2 * u)]
      },
      tint,
      S.Stone,
      (u, v) => 0.88 + 0.091 * Math.sin(v * 60 * pi) * k,
    )
  b.grid(
    10,
    1,
    (u, v) => {
      const [p, q, z] = surface(u, 0, 1)
      return [p, q, z * (1 - 2 * v)]
    },
    tint,
    S.Stone,
  )
}
export function ridgePair(p: Pen, x: number, y: number, w: number, trim: string) {
  if (!p.textures) return
  const b = new Joinery()
  const h = Math.min(3.85, Math.max(1.12, w * 0.047))
  for (const dir of [-1, 1]) ridgeEnd(b, dir, x * dir, y - h * 0.043, h, trim)
  mountCraft(p, p.site, '鸱尾', b, 823)
}

// Raised centre, eight petals and pearl border on a 145 mm terminal tile.
// Use the disc only at the pavilion beside Taiye, not every eave in the city.
export function lotusEnd(b: Joinery, x: number, y: number, z: number, dir: number) {
  b.grid(
    20,
    2,
    (u, v) => [
      x + 0.0725 * Math.sin(u * 2 * pi),
      y + 0.0725 * Math.cos(u * 2 * pi),
      z + dir * (v * 0.076 - 0.046),
    ],
    '#494744',
    S.MouldedTile,
  )
  b.grid(
    64,
    15,
    (u, v) => {
      const theta = u * 2 * pi
      const r = v * 0.0725
      const inner = 0.007 * Math.exp(-v * v * 79)
      const rim = 0.0047 * Math.exp(-((v - 0.89) ** 2) * 705)
      const flower =
        0.0089 *
        Math.sin(pi * Math.min(1, Math.max(0, (v - 0.117) / 0.47))) ** 1.64 *
        (0.51 + 0.49 * Math.cos(theta * 8))
      const beads = 0.0038 * Math.exp(-((v - 0.69) ** 2) * 306) * (0.5 + 0.5 * Math.cos(theta * 26))
      return [
        x + r * Math.sin(theta),
        y + r * Math.cos(theta),
        z + dir * (0.03 + inner + flower + rim + beads),
      ]
    },
    '#595550',
    S.MouldedTile,
    (u, v) => 0.86 + 0.109 * Math.cos(v * 13) + 0.063 * Math.sin(16 * pi * u),
  )
}

// A convex, square-headed stud. Door-leaf size and number of rows are schematic.
export function squareNail(b: Joinery, x: number, y: number, z: number, dir: number) {
  b.grid(
    16,
    5,
    (u, v) => {
      const a = u * 2 * pi
      const q = (t: number) => Math.sign(t) * Math.abs(t) ** 0.287
      const r = 0.097 * (1 - v * v)
      return [x + dir * 0.066 * v, y + r * q(Math.cos(a)), z + r * q(Math.sin(a))]
    },
    '#927045',
    S.Brass,
    (_, v) => 0.737 + 0.201 * v,
  )
}
