import * as T from 'three'
import type { Pen } from '../pen'
import { Joinery, Surface as S, coating, type XYZ } from './joinery'

/** Joined details belong to the monument, so that isolating the evidence
 * layer does not hide the door, roof trim or structural parts. */
export function mountCraft(p: Pen, id: string, label: string, b: Joinery, range: number) {
  if (!p.textures) return
  const geo = b.finish(),
    mat = coating(p)
  const mesh = new T.Mesh(geo, mat)
  const { x, y, z, a, s } = p.base
  mesh.rotation.y = a
  mesh.position.set(x, y, z)
  mesh.scale.setScalar(s)
  mesh.castShadow = true
  mesh.receiveShadow = true
  mesh.name = id + label
  p.siteOf.set(mesh, new Map([[0, id]]))
  p.group.add(mesh)
  p.stats.instances++
  p.extensions.push({
    update(camera) {
      mesh.visible = mesh.position.distanceToSquared(camera.position) < range * range
    },
    dispose() {
      geo.dispose()
      mat.dispose()
    },
  })
}

const pi = Math.PI,
  sides = [-1, 1],
  sin = Math.sin,
  cos = Math.cos
const brick = '#c0a17c',
  baked = '#a98c71',
  sun = '#d8b78f',
  shadow = '#735e4e',
  marble = '#b2a692',
  ash = '#868376'
const profile = [0, 1, 2, 3]
// Angle is local to the tower. A panel can be described once for all four
// sides, with a real opening revealing the shaded reveal behind its jamb.
function facade(b: Joinery, side: number) {
  const a = (side * pi) / 2,
    c = cos(a),
    s = sin(a)
  const point = (x: number, y: number, z: number): XYZ => [c * x + s * z, y, c * z - s * x]
  const block = (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    tone: string,
    kind = S.Brick,
  ) => {
    b.box(...point(x, y, z), w, h, d, tone, kind, a)
  }
  return { point, block }
}
type Skin = ReturnType<typeof facade>
function surround(
  b: Joinery,
  { point, block }: Skin,
  y: number,
  z: number,
  r: number,
  h: number,
  low: boolean,
) {
  const sill = low ? 0.061 : 0.509
  const lintel = y + sill + h,
    stone = low ? ash : baked
  for (const k of sides) {
    block(k * (r + 0.149), y + sill + h * 0.5, z, 0.296, h, 0.38, stone, low ? S.Stone : S.Brick)
    block(k * (r + 0.167), y + sill + 0.14, z + 0.039, 0.39, 0.28, 0.48, marble, S.Stone)
    block(k * (r + 0.151), lintel - 0.097, z + 0.033, 0.397, 0.194, 0.44, stone)
  }
  block(0, y + sill + 0.036, z - 0.038, 2 * r + 0.31, 0.106, 0.712, ash, S.Stone)
  if (low) {
    block(0, lintel - 0.043, z + 0.066, 2 * r + 0.86, 0.412, 0.423, ash, S.Stone)
    block(0, lintel + 0.176, z + 0.059, 2 * r + 0.931, 0.083, 0.503, marble, S.Stone)
    block(0, lintel - 0.237, z + 0.099, 2 * r + 0.799, 0.066, 0.411, marble, S.Stone)
    // An incised vine on the edging. No copied relief or invented inscription.
    b.grid(
      183,
      4,
      (u, v) =>
        point(
          (u - 0.5) * (2 * r + 0.596),
          lintel - 0.038 + 0.093 * sin(u * 22 * pi) + 0.036 * (v - 0.5),
          z + 0.289 + 0.014 * sin(v * pi),
        ),
      marble,
      S.Stone,
    )
    for (let j = -8; j <= 8; j++) {
      const x = j * 0.188
      b.grid(
        12,
        4,
        (u, v) =>
          point(
            x + 0.119 * (u - 0.5),
            lintel - 0.048 + (j % 2 ? 1 : -1) * (0.048 + 0.026 * sin(u * pi) * (2 * v - 1)),
            z + 0.288 + 0.031 * sin(pi * u) * sin(pi * v),
          ),
        marble,
        S.Stone,
      )
    }
  }
  // The lighter keystones alternate with recessed mortar cuts. The opening
  // is not a painted surface and reads in profile from the slope below.
  const tip = r + 0.276
  for (let i = 0; i < 19; i++) {
    const at = (u: number) => ((i + 0.029 + u * 0.942) * pi) / 19
    const ring = (u: number, v: number, d: number): XYZ => {
      const t = at(u),
        radius = r + (tip - r) * v
      return point(radius * cos(t), lintel + radius * sin(t), z + d)
    }
    b.grid(4, 1, (u, v) => ring(u, v, 0.085), i % 3 === 0 ? sun : brick, S.Brick)
    b.grid(4, 1, (u, v) => ring(u, 0, 0.085 - v * 0.462), baked, S.Brick)
    b.grid(4, 1, (u, v) => ring(u, 1, 0.085 - v * 0.11), baked, S.Brick)
  }
}

function arch(
  b: Joinery,
  face: Skin,
  y: number,
  z: number,
  r: number,
  h: number,
  height: number,
  low: boolean,
) {
  const sill = low ? 0.061 : 0.509,
    t = y + sill + h
  // Deep unlit chamber behind the arch. The opening reveals a threshold,
  // side returns and a timber screen, with daylight on their leading edges.
  face.block(0, y + height / 2, z - 1.746, 2 * r + 0.72, height, 0.16, '#292021', S.Wood)
  if (!low) face.block(0, y + sill / 2, z - 0.861, 2 * r, sill, 1.714, baked)
  for (const k of sides) {
    face.block(k * (r + 0.235), y + height / 2, z - 0.818, 0.47, height, 1.66, baked)
    face.block(k * (r - 0.067), y + h * 0.5 + sill, z - 0.551, 0.142, h, 0.171, '#53382a', S.Wood)
  }
  face.block(0, y + sill + h * 0.5, z - 1.337, 2 * r, h, 0.129, '#3f2b22', S.Plank)
  for (const k of [-1, 0, 1])
    face.block(k * r * 0.72, y + h * 0.5 + sill, z - 1.251, 0.121, h, 0.133, '#66412b', S.Wood)
  for (const k of [0.19, 0.76, 0.92])
    face.block(0, y + sill + h * k, z - 1.207, 2 * r, 0.104, 0.089, '#67442b', S.Wood)
  for (const k of sides)
    face.block(k * 0.153, y + sill + h * 0.46, z - 1.201, 0.057, 0.206, 0.046, '#ad8650', S.Brass)
  const xx = (u: number) => cos(pi * u) * r
  const yy = (u: number) => t + sin(pi * u) * r
  b.grid(40, 2, (u, v) => face.point(xx(u), yy(u) + (height + y - yy(u)) * v, z), brick, S.Brick)
  b.grid(40, 1, (u, v) => face.point(xx(u), yy(u), z - 1.78 * v), shadow, S.Brick)
  surround(b, face, y, z, r, h, low)
}

function tablets(b: Joinery, { block, point }: Skin, y: number, z: number) {
  for (const k of sides) {
    const x = k * 4.11
    block(x, y + 0.182, z + 0.092, 1.77, 0.364, 0.53, ash, S.Stone)
    block(x, y + 0.393, z + 0.156, 1.563, 0.19, 0.472, marble, S.Stone)
    block(x, y + 1.622, z + 0.139, 1.338, 2.37, 0.28, ash, S.Stone)
    block(x, y + 1.669, z + 0.285, 1.141, 2.166, 0.036, '#625f52', S.Stone)
    for (const i of sides)
      block(x + 0.614 * i, y + 1.612, z + 0.312, 0.102, 2.376, 0.137, marble, S.Stone)
    b.grid(
      36,
      3,
      (u, v) => point(x + 0.669 * cos(pi * u), y + 2.787 + 0.422 * sin(u * pi) * v, z + 0.305),
      marble,
      S.Stone,
    )
    b.grid(
      36,
      1,
      (u, v) =>
        point(x + 0.669 * cos(pi * u), y + 2.787 + 0.422 * sin(u * pi), z + 0.305 - 0.318 * v),
      ash,
      S.Stone,
    )
  }
}

/** Seven registers are an interpretation. The 9/7/5 pilaster count of
 * today's outer casing is not used as a measured eighth-century elevation. */
export function pagodaBody(p: Pen, floors: number, h: number) {
  if (!p.textures) return
  const skin = new Joinery(),
    ornament = new Joinery()
  for (let i = 0; i < floors; i++) {
    const level = i * h + 2,
      span = 21 * (1 - (0.57 * i) / floors),
      r = span / 2
    const aperture = Math.min(1.28, span * 0.074),
      rise = i === 0 ? 3.395 : 2.99
    const shaft = h - 1.19
    const bays = i < 2 ? 7 : 5
    // Each course projects a little beyond the one supporting it. A recessed
    // dark band under the fascia makes the section legible in raking light.
    skin.box(0, level + 0.069, 0, span + 0.24, 0.138, span + 0.24, baked, S.Brick)
    skin.box(0, level + 0.21, 0, span + 0.141, 0.149, span + 0.141, brick, S.Brick)
    skin.box(0, level + shaft - 0.17, 0, span + 0.293, 0.34, span + 0.293, brick, S.Brick)
    for (let j = 0; j < 9; j++) {
      const e = span + [0.21, 0.319, 0.577, 0.778, 0.98, 1.19, 1.416, 1.701, 1.83][j]
      skin.box(
        0,
        level + shaft + 0.064 + j * 0.132,
        0,
        e,
        0.135,
        e,
        [shadow, baked, baked, baked, brick, baked, sun, baked, sun][j],
        S.Brick,
      )
    }
    for (const side of profile) {
      const face = facade(skin, side),
        edge = facade(ornament, side)
      for (const k of sides)
        face.block(
          k * (r + aperture) * 0.5,
          level + shaft * 0.5,
          r - 0.897,
          r - aperture,
          shaft,
          1.79,
          brick,
        )
      arch(skin, face, level, r, aperture, rise, shaft, i === 0)
      for (let j = 0; j <= bays; j++) {
        const x = (j / bays - 0.5) * (span - 0.571)
        const w = 0.433 - 0.013 * i
        face.block(x, level + shaft * 0.488, r + 0.033, w, shaft * 0.963, 0.313, sun)
        face.block(x, level + 0.318, r + 0.073, w + 0.173, 0.257, 0.377, baked)
        face.block(x, level + shaft - 0.508, r + 0.13, w + 0.195, 0.382, 0.277, sun)
        face.block(x, level + shaft - 0.316, r + 0.17, w + 0.412, 0.141, 0.346, baked)
        edge.block(x, level + shaft - 0.215, r + 0.228, w + 0.62, 0.11, 0.332, sun)
      }
      const n = Math.round(span / 0.348)
      for (let j = 0; j < n; j++) {
        const x = ((j + 0.5) / n - 0.5) * span
        ornament.box(
          ...edge.point(x, level + shaft + 0.201, r + 0.111),
          0.227,
          0.167,
          0.221,
          j % 4 ? brick : baked,
          S.Brick,
          pi / 4,
        )
      }
      if (i === 0 && side === 0) tablets(ornament, edge, level, r)
    }
  }
  // Compact stepped cap and a ringed finial. Their silhouette is conjectural.
  const y = floors * h + 2,
    span = 21 * (1 - (0.57 * (floors - 1)) / floors)
  for (let i = 0; i < 12; i++) {
    const w = span * (1 - i * 0.063)
    skin.box(0, y + 0.057 + i * 0.133, 0, w, 0.143, w, i % 3 ? baked : brick, S.Brick)
  }
  skin.lathe(
    0,
    y + 1.57,
    0,
    [
      [0, 1.37],
      [0.15, 1.393],
      [0.31, 1.11],
      [0.51, 0.99],
      [0.77, 0.57],
      [1.14, 0.511],
      [3.9, 0.235],
      [4.51, 0.175],
      [5.04, 0.013],
    ],
    '#92704c',
    S.Brass,
    36,
  )
  for (let i = 0; i < 7; i++) {
    const r = 1.287 - i * 0.122
    skin.lathe(
      0,
      y + 2.593 + i * 0.397,
      0,
      [
        [0, 0.471],
        [0.064, r],
        [0.14, r + 0.011],
        [0.19, r * 0.943],
        [0.243, 0.325],
      ],
      '#805738',
      S.Brass,
      28,
    )
  }
  skin.ball(0, y + 5.847, 0, 0.871, 1.101, 0.871, '#ae855b', S.Brass)
  mountCraft(p, p.site, '塔身及门楣', skin, 18300)
  mountCraft(p, p.site, '塔檐及南门双碑', ornament, 261)
}
// The pillar footprint comes from published measurements. The smooth
// transition to the timber shaft is a turned section rather than a drum.
function foot(b: Joinery, x: number, z: number) {
  b.box(x, 0.101, z, 1.403, 0.202, 1.403, '#898073', S.Stone)
  b.box(x, 0.207, z, 1.374, 0.042, 1.374, '#b4a896', S.Stone)
  b.lathe(
    x,
    0.224,
    z,
    [
      [0, 0.621],
      [0.043, 0.611],
      [0.082, 0.593],
      [0.128, 0.549],
      [0.168, 0.497],
      [0.177, 0.483],
      [0.19, 0.491],
      [0.205, 0.487],
      [0.223, 0.418],
      [0.231, 0.389],
    ],
    '#b0a691',
    S.Stone,
    40,
  )
  b.lathe(
    x,
    0.453,
    z,
    [
      [0, 0.381],
      [0.042, 0.381],
      [0.069, 0.361],
      [0.127, 0.356],
    ],
    '#502b20',
    S.Wood,
    40,
  )
}
function door(b: Joinery, u: number, z: number, w: number, h: number, n: number) {
  const ox = '#672015',
    red = '#8a311d',
    pale = '#a5492c',
    metal = '#aa7540',
    dark = '#412216'
  // Details on the doors are interpretive and do not copy a temple's nail count.
  const height = h * 0.504,
    span = w * 0.396
  b.box(u, 0.127, z + 0.187, w * 0.94, 0.254, 0.425, '#938372', S.Stone)
  b.box(u, 0.294, z + 0.247, w * 0.903, 0.116, 0.39, dark, S.Wood)
  b.box(u, height + 0.423, z + 0.274, w * 0.958, 0.327, 0.491, ox, S.Wood)
  for (const k of sides) {
    const center = u + k * span * 0.514
    b.box(center, 0.35 + height * 0.5, z + 0.093, span, height, 0.163, dark, S.Wood)
    for (let j = 0; j < 8; j++) {
      const x = center + ((j + 0.5) / 8 - 0.5) * span
      b.box(
        x,
        0.327 + height * 0.5,
        z + 0.199,
        span / 8 - 0.007,
        height - 0.043,
        0.112,
        (j + n) % 3 ? red : '#80301e',
        S.Wood,
      )
    }
    b.box(
      center + k * span * 0.459,
      0.351 + height * 0.5,
      z + 0.266,
      0.132,
      height,
      0.109,
      ox,
      S.Wood,
    )
    b.box(u + k * 0.073, 0.344 + height * 0.5, z + 0.264, 0.104, height, 0.087, ox, S.Wood)
    b.box(
      u + k * span * 1.105,
      0.288 + height * 0.5,
      z + 0.318,
      0.261,
      height + 0.123,
      0.351,
      ox,
      S.Wood,
    )
    b.box(u + k * span * 1.105, 0.434, z + 0.382, 0.307, 0.408, 0.35, dark, S.Wood)
    for (const a of [0.36, 0.736]) {
      b.box(u + k * w * a * 0.5, height + 0.441, z + 0.577, 0.293, 0.293, 0.316, pale, S.Wood)
      b.post(u + k * w * a * 0.5, height + 0.608, z + 0.603, 0.092, 0.064, metal, S.Brass)
    }
    for (let j = 0; j < 7; j++) {
      const y = 0.698 + (j * (height - 0.804)) / 6
      for (let i = 0; i < 4; i++) {
        const x = center + span * ((i + 0.5) / 4 - 0.5) * 0.83
        b.grid(
          8,
          3,
          (a, v) => [
            x + cos(2 * pi * a) * 0.056 * cos(v * pi * 0.5),
            y + sin(2 * pi * a) * 0.056 * cos(v * pi * 0.5),
            z + 0.256 + 0.039 * sin(v * pi * 0.5),
          ],
          metal,
          S.Brass,
        )
      }
    }
    const lock = u + k * 0.263
    b.grid(
      32,
      6,
      (a, v) => {
        const theta = 2 * pi * a,
          r = (0.161 + 0.012 * sin(theta * 8)) * v
        return [
          lock + r * cos(theta),
          1.887 + r * sin(theta),
          z + 0.284 + 0.046 * cos((v * pi) / 2),
        ]
      },
      metal,
      S.Brass,
    )
    b.ball(lock, 1.893, z + 0.348, 0.097, 0.081, 0.124, '#604023', S.Brass)
    b.grid(
      28,
      7,
      (u, v) => {
        const a = u * 2 * pi,
          r = 0.123 + 0.018 * cos(v * 2 * pi)
        return [lock + r * cos(a), 1.781 + r * sin(a), z + 0.39 + 0.017 * sin(v * 2 * pi)]
      },
      '#926137',
      S.Brass,
    )
  }
}
function mullions(b: Joinery, x: number, z: number, w: number, y: number, h: number) {
  b.box(x, y + h * 0.5, z + 0.053, w, h, 0.126, '#2e231e', S.Wood)
  for (const k of sides) {
    b.box(x + k * w * 0.488, y + h * 0.5, z + 0.21, 0.149, h + 0.117, 0.214, '#672e20', S.Wood)
    b.box(x, y + 0.5 * h + k * 0.489 * h, z + 0.21, w + 0.148, 0.168, 0.274, '#82331e', S.Wood)
  }
  const n = Math.max(9, Math.round(w / 0.163))
  for (let j = 1; j < n; j++)
    b.box(
      x + w * (j / n - 0.5),
      y + h * 0.5,
      z + 0.195,
      0.067,
      h,
      0.117,
      j % 3 ? '#865034' : '#774124',
      S.Wood,
    )
}
/** Front closure is an analogy with surviving Tang carpentry. Bay count,
 * screen height, decorative metalwork and colour are reconstruction choices. */
export function courtFacade(p: Pen, w: number, d: number, h: number, bays: number) {
  if (!p.textures) return
  const b = new Joinery(),
    step = w / bays,
    z = d * 0.34
  for (const s of sides) {
    for (let j = 0; j <= bays; j++) foot(b, -w / 2 + step * j, s * d * 0.49)
    for (let j = 1; j < 4; j++) foot(b, (s * w) / 2, d * (j - 2) * 0.25)
    b.box(0, h * 0.773, s * d * 0.523, w * 1.056, 0.076, 0.273, '#ae5735')
  }
  for (let j = 0; j < bays; j++) {
    const x = step * (j + 0.5) - w / 2,
      mid = Math.abs(j + 0.5 - bays * 0.5)
    if (mid <= 2) {
      door(b, x, z, step, h, j)
      const high = h * 0.504 + 0.641
      mullions(b, x, z, step * 0.827, high, h * 0.783 - high)
    } else {
      b.box(x, 1.07, z + 0.132, step * 0.958, 2.109, 0.267, '#ceb796', S.Lime)
      b.box(x, 0.263, z + 0.233, step * 0.951, 0.31, 0.209, '#875338')
      b.box(x, 1.955, z + 0.238, step * 0.96, 0.218, 0.319, '#733722')
      mullions(b, x, z, step * 0.904, 2.128, h * 0.783 - 2.16)
    }
    b.post(x - step * 0.5, h * 0.401, z + 0.095, 0.484, h * 0.792, '#872f1e')
    b.box(x, h * 0.777, z + 0.161, step, 0.41, 0.561, '#873520')
  }
  b.post(w * 0.5, h * 0.401, z + 0.095, 0.484, h * 0.792, '#872f1e')
  if (p.site === 'hanyuan') {
    // Localised use of a stamped square floor, not wall cladding.
    b.box(0, 0.018, 13.203, 56.072, 0.019, 1.63, '#91877c', S.Impressed)
    b.box(0, 0.018, 9.291, 26.08, 0.019, 0.978, '#938574', S.Impressed)
  }
  mountCraft(p, p.site, '前檐板门与柱础', b, 3180)
}
// The western bridge crossed a north-south strip of tamped dark tiles, with
// lotus impressions interspersed. Only the width and material are constrained.
export function imperialApproach(p: Pen, w: number, west: boolean) {
  const b = new Joinery()
  const top = 0.391,
    span = 2.75
  for (const dir of sides) {
    const ground = (d: number) => {
      const [x, y, z] = p.world(0, 0, dir * d)
      return (p.ground.elevation(x, z) + 0.095 - y) / p.base.s
    }
    const foot = ground(3.4 + span),
      base = p.base
    const ramp = (t: number) => top + (foot - top) * t
    const [x, y, z] = p.world(0, 0, dir * (3.4 + span / 2))
    p.ground.bridges.push({
      x,
      z,
      width: w * base.s,
      len: span * base.s,
      angle: base.a,
      high: (t) => y + base.s * ramp(0.5 + t * dir),
    })
    if (!p.textures) continue
    const edge = (u: number, v: number): XYZ => [(u - 0.5) * w, ramp(v), dir * (3.398 + span * v)]
    b.grid(2, 3, edge, '#9d8973', S.Brick)
    for (const i of [0, 1])
      b.grid(
        1,
        2,
        (u, v) => {
          const [x, y, z] = edge(i, v)
          return [x, y - u * 0.419, z]
        },
        '#7c6555',
        S.Brick,
      )
    if (west) {
      const h = (t: number) => (t < span ? ramp(t / span) : ground(t + 3.4))
      const width = 1.1,
        len = dir < 0 ? 12.1 : 8.8
      // Separate the side joints. Stamping only a few pavers preserves the
      // plain carbon-dark field and the scale at which feet meet the stone.
      b.grid(
        3,
        Math.round(len / 0.55),
        (u, v) => [(u - 0.5) * width, h(len * v) + 0.025, dir * (3.4 + len * v)],
        '#767974',
        S.Paving,
      )
      for (const sign of sides)
        b.grid(
          1,
          Math.round(len / 0.55),
          (u, v) => [sign * (width * 0.5 + u * 0.069), h(len * v) + 0.026, dir * (3.4 + len * v)],
          '#575858',
          S.Brick,
        )
    }
  }
  if (p.textures) mountCraft(p, p.site, '御道桥坡与步行砖道', b, 436)
}
