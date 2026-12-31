import { Joinery, Surface as S, type XYZ } from './joinery'
import type { BufferGeometry } from 'three'
import type { Pen } from '../pen'

const roofGray = '#484847',
  white = '#dcc8a8',
  dark = '#462819',
  iron = '#49362a'
const pi = Math.PI
export type House =
  | 'gallery'
  | 'inn'
  | 'home'
  | 'cottage'
  | 'residence'
  | 'workshop'
  | 'loft'
  | 'court'
  | 'front'
  | 'upper'
  | 'boundary'
  | 'rampart'
  | 'garden'
  | 'portal'
  | 'canopy'
export type Quality = 0 | 1 | 2 // street, district, horizon
export const dims: Record<House, XYZ> = {
  gallery: [18, 4, 4.2],
  inn: [14.08, 10.13, 12.44],
  home: [14, 4, 8],
  cottage: [10, 3.45, 6.4],
  residence: [18, 5.3, 10.8],
  workshop: [12, 3.7, 7.2],
  loft: [14, 7.5, 8],
  court: [26, 7.7, 14],
  front: [12, 4.55, 8],
  upper: [12, 8.25, 8],
  boundary: [16, 3, 2.5],
  rampart: [16, 8, 10],
  garden: [16, 2, 1],
  portal: [12, 4.8, 4],
  canopy: [7, 10, 7],
}

export function bracket(
  b: Joinery,
  x: number,
  y: number,
  z: number,
  k: number,
  c: string,
  side = 1,
) {
  const pad = (X: number, Y: number, Z: number, w: number, h: number, d: number, tint: string) =>
    b.box(x + k * X, y + k * Y, z + side * k * Z, k * w, k * h, k * d, tint)
  pad(0, 0, 0, 0.51, 0.22, 0.45, c)
  pad(0, 0.144, 0.027, 0.62, 0.116, 0.54, c)
  pad(0, 0.263, 0.279, 0.21, 0.179, 1.28, c)
  pad(0, 0.28, 0.041, 1.37, 0.16, 0.205, c)
  for (const dir of [-1, 1]) {
    pad(dir * 0.58, 0.43, 0.05, 0.29, 0.19, 0.31, c)
    pad(dir * 0.74, 0.585, 0.05, 0.96, 0.144, 0.18, c)
    pad(dir * 1.05, 0.71, 0.05, 0.26, 0.169, 0.281, c)
    b.beam(
      [x + 0.11 * k * dir, y + 0.23 * k, z],
      [x + 0.65 * k * dir, y + 0.44 * k, z],
      0.14 * k,
      c,
    )
  }
  pad(0, 0.447, 0.767, 0.354, 0.186, 0.32, c)
  pad(0, 0.58, 0.77, 1.22, 0.127, 0.205, c)
  for (const dir of [-1, 1]) pad(dir * 0.494, 0.699, 0.77, 0.26, 0.19, 0.28, c)
  pad(0, 0.715, 0.71, 0.21, 0.146, 0.55, c)
}

export function eaves(
  b: Joinery,
  w: number,
  d: number,
  y: number,
  rise: number,
  hip: number,
  lod: Quality,
  wood: string,
  hue = roofGray,
) {
  const tip = Math.min(rise * 0.089, d * 0.036)
  function face(i: number, u: number, v: number): XYZ {
    const edge = (u - 0.5) * 2,
      along = i % 2 === 0
    const X = along ? w * edge * 0.5 * (1 - hip * v) : (1 - hip * v) * w * 0.5
    const Z = along ? d * 0.5 * (1 - v) : -edge * d * 0.5 * (1 - v)
    const Y = y + rise * v * (0.725 + 0.275 * v) + tip * Math.pow(Math.abs(edge), 4) * (1 - v)
    return [i < 2 ? X : -X, Y, i < 2 ? Z : -Z]
  }
  for (let i = 0; i < 4; i++) {
    if (i % 2 && hip < 0.12) continue
    const cols = lod === 0 ? (i % 2 ? 8 : 18) : lod === 1 ? (i % 2 ? 3 : 6) : 1
    const rows = lod === 0 ? 7 : lod === 1 ? 2 : 1
    b.grid(
      cols,
      rows,
      (u, v) => face(i, u, v),
      hue,
      S.Pantile,
      (u, v) => v * 0.23 + 0.82,
    )
    if (lod === 2) continue
    b.grid(
      cols,
      1,
      (u, v) => {
        let [x, h, z] = face(i, u, 0)
        return [x, h - 0.22 * v, z]
      },
      '#39302a',
      S.Wood,
    )
    b.grid(
      cols,
      1,
      (u, v) => {
        let [x, h, z] = face(i, u, 0)
        return [x * (1 - 0.24 * v), h - 0.22 + 0.24 * v, z * (1 - 0.37 * v)]
      },
      wood,
      S.Plank,
      () => 0.59,
    )
    if (lod === 0 && i % 2 === 0) {
      const dir = i === 0 ? 1 : -1
      const n = Math.ceil(w / 0.293)
      for (let j = 0; j < n; j++) {
        const u = (j + 0.5) / n,
          [x, h, z] = face(i, u, 0)
        // Exposed sawn rafter tails and round tile ends underneath the lip.
        b.beam([x, h - 0.256, z - dir * 0.06], [x, h + 0.016, z - dir * 1.84], 0.119, wood)
        b.form(
          endCap(),
          x,
          h + 0.021,
          z + dir * 0.036,
          0.181,
          0.17,
          0.165,
          '#514d47',
          S.Stone,
          0,
          pi / 2,
        )
        if (j % 2 === 0 || w < 22) {
          b.grid(
            4,
            5,
            (q, v) => {
              const [X, Y, Z] = face(i, u, v)
              return [X + Math.cos(q * pi) * 0.089 * (1 - hip * v), Y + 0.092 * Math.sin(pi * q), Z]
            },
            '#55514a',
            S.Pantile,
          )
        }
      }
    }
    if (hip >= 0.12 && i % 2 === 0) {
      for (const edge of [0, 1]) {
        function side(a: number): XYZ {
          const [x, h, z] = face(i, edge, a)
          return [x, h + 0.061, z]
        }
        const nn = lod === 0 ? 7 : 2
        for (let j = 0; j < nn; j++)
          b.beam(side(j / nn), side((j + 1) / nn), 0.18, '#585655', S.Stone)
      }
    }
  }
  if (hip < 0.12)
    for (const k of [-1, 1]) {
      const x = w * k * 0.422
      b.quad(
        [x, y - 0.06, -d * 0.435],
        [x, y - 0.06, d * 0.435],
        [x, y + rise, 0.02],
        [x, y + rise, -0.02],
        white,
        S.Lime,
        0.64,
      )
      if (!lod) {
        b.box(x, y + rise * 0.27, 0, 0.14, 0.24, d * 0.66, wood)
        for (const side of [-1, 1])
          b.beam([x, y + rise * 0.97, 0], [x, y - 0.17, side * d * 0.497], 0.121, wood)
      }
    }
  if (lod === 2) return
  const ridge = w * (1 - hip)
  b.box(0, y + rise + 0.017, 0, ridge + 0.11, 0.29, 0.33, '#595553', S.Stone)
  b.box(0, y + rise + 0.177, 0, ridge + 0.27, 0.082, 0.38, '#767065', S.Stone)
  for (const s of [-1, 1]) {
    const X = ridge * 0.494 * s
    b.box(X, y + rise + 0.244, 0, 0.38, 0.38, 0.34, '#4b4a45', S.Stone)
    if (lod === 0 && hip > 0.2) {
      // Tapered, inward turning ceramic finial, modelled in section.
      b.grid(
        12,
        10,
        (u, v) => [
          X + s * (0.21 * Math.sin(v * 4) + Math.cos(u * 2 * pi) * (0.34 - 0.32 * v)),
          y + rise + 0.1 + v * Math.min(1.57, rise * 0.412),
          Math.sin(u * 2 * pi) * (0.215 - 0.19 * v),
        ],
        '#484440',
        S.Ceramic,
      )
    }
  }
}
import { CylinderGeometry } from 'three'
let disk: BufferGeometry
const endCap = () => (disk ??= new CylinderGeometry(0.5, 0.5, 1, 8))

function fence(b: Joinery, type: House, lod: Quality) {
  const [w, h, d] = dims[type],
    ramp = type === 'rampart',
    garden = type === 'garden'
  const c = garden ? '#c7b596' : ramp ? '#ad885e' : '#be9e70'
  const top = d * (ramp ? 0.635 : 0.78)
  for (const dir of [-1, 1]) {
    b.quad(
      [-w * 0.5, -0.85, d * 0.5 * dir],
      [w * 0.5, -0.85, d * 0.5 * dir],
      [w * 0.5, h, top * 0.5 * dir],
      [-w * 0.5, h, top * 0.5 * dir],
      c,
      S.Earth,
    )
    b.quad(
      [w * 0.5 * dir, -0.85, -d * 0.5],
      [w * 0.5 * dir, -0.85, d * 0.5],
      [w * 0.5 * dir, h, top * 0.5],
      [w * 0.5 * dir, h, -top * 0.5],
      c,
      S.Earth,
    )
    b.quad(
      [-w * 0.503, h - 0.04, dir * (top * 0.5 + 0.13)],
      [w * 0.503, h - 0.04, dir * (top * 0.5 + 0.13)],
      [w * 0.503, h + 0.18, 0],
      [-w * 0.503, h + 0.18, 0],
      ramp ? '#998267' : roofGray,
      ramp ? S.Earth : S.Pantile,
    )
  }
  if (lod === 2) return
  if (ramp) {
    for (const side of [-1, 1]) {
      b.box(0, h + 0.16, side * top * 0.431, w, 0.6, 0.64, c, S.Earth)
      for (let j = 0; j < 5; j++) {
        b.box((w * (j - 2)) / 5, h + 0.761, side * top * 0.431, 1.98, 0.87, 0.62, c, S.Earth)
        b.box(
          (w * (j - 2)) / 5,
          h + 1.201,
          side * top * 0.431,
          2.01,
          0.087,
          0.707,
          '#86725d',
          S.Stone,
        )
      }
    }
  } else {
    b.box(0, h + 0.159, 0, w + 0.04, 0.153, 0.29, '#575049', S.Stone)
    b.box(0, 0.051, 0, w, 0.46, d + 0.09, '#71634e', S.Stone)
    for (const side of [-1, 1]) {
      b.box(0, h - 0.114, side * top * 0.5, w + 0.04, 0.133, 0.288, '#716250', S.Wood)
      if (!lod)
        for (let j = 0; j < 54; j++)
          b.form(
            endCap(),
            ((j - 26.5) * w) / 54,
            h + 0.002,
            side * (top * 0.5 + 0.105),
            0.177,
            0.152,
            0.15,
            roofGray,
            S.Stone,
            0,
            pi / 2,
          )
    }
  }
}
export function rail(b: Joinery, x: number, y: number, z: number, w: number, c: string, n = 5) {
  for (const h of [0.217, 0.832]) b.box(x, y + h, z, w, 0.083, 0.119, c)
  for (let i = 0; i <= n; i++) b.box(x + w * (i / n - 0.5), y + 0.496, z, 0.111, 0.992, 0.111, c)
  for (let i = 1; i < n * 6; i++)
    if (i % 6) b.box(x + w * (i / (n * 6) - 0.5), y + 0.516, z, 0.044, 0.595, 0.039, c)
}
// A projecting second storey around a narrower timber core. Both faces of
// a corner remain open to the crossing. The stand, roof line and joinery
// are an interpretation, not a building located in the excavation plan.
function inn(b: Joinery, lod: Quality) {
  const pillar = '#722921',
    beam = '#7c2f1c',
    plank = '#563124',
    sand = '#b6a17b'
  eaves(b, 18.6, 16.75, 10.13, 3.63, 0.567, lod, pillar, '#464749')
  eaves(b, 18.98, 17.21, 4.95, 2.17, 0.186, lod, plank, '#4c4c4a')
  b.box(0, 2.672, 0, 12.66, 5.6, 10.12, plank, S.Plank)
  b.box(0, 7.53, 0, 11.17, 4.704, 9.42, '#a78969', S.Lime)
  if (lod === 2) return
  b.box(0, 0.119, 0, 15, 0.671, 13.35, '#897461', S.Brick)
  b.box(0, 0.493, 0, 15.184, 0.16, 13.527, sand, S.Stone)
  b.box(0, 5.42, 0, 14.64, 0.465, 12.86, plank, S.Plank)
  b.box(0, 9.757, 0, 14.72, 0.61, 13.12, '#53211b')
  for (let face = 0; face < 4; face++) {
    const a = (face * pi) / 2
    const [c, s] = [Math.cos(a), Math.sin(a)]
    const box = (
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      d: number,
      hue: string,
      kind = S.Wood,
    ) => b.box(x * c + z * s, y, z * c - x * s, w, h, d, hue, kind, a)
    const span = face % 2 ? 12.44 : 14.08,
      dist = face % 2 ? 7.04 : 6.22,
      bays = face % 2 ? 3 : 5
    for (const upper of [false, true]) {
      const y = upper ? 5.74 : 0.589,
        cap = upper ? 9.14 : 4.347
      const z = upper ? (face % 2 ? 5.66 : 4.75) : face % 2 ? 6.43 : 5.13
      const width = (upper ? (face % 2 ? 9.47 : 11.26) : face % 2 ? 10.21 : 12.72) / bays
      for (let j = 0; j < bays; j++) {
        const mid = width * (j + 0.5 - bays * 0.5)
        box(
          mid,
          y + 0.495 * (cap - y),
          z,
          width - 0.066,
          cap - y,
          0.098,
          upper ? '#cba56c' : '#2b1b13',
          upper ? S.Window : S.Wood,
        )
        if (!lod) {
          for (const side of [-1, 1]) {
            box(
              mid + side * (width * 0.5 - 0.077),
              y + 0.5 * (cap - y),
              z + 0.083,
              0.115,
              cap - y,
              0.157,
              pillar,
            )
            if (!upper) {
              box(
                mid + side * (width * 0.5 - 0.289),
                2.43,
                z + 0.086,
                0.37,
                3.63,
                0.105,
                plank,
                S.Plank,
              )
              box(mid + side * (width * 0.5 - 0.443), 2.43, z + 0.17, 0.07, 3.64, 0.066, beam)
            }
          }
          if (!upper) box(mid, 3.74, z + 0.146, width - 0.79, 0.895, 0.101, '#d5ad6c', S.Window)
          if (upper)
            for (let q = -1; q < 2; q++)
              box(mid + width * 0.246 * q, 7.66, z + 0.14, 0.062, 3.41, 0.081, beam)
          for (const h of [y + 0.05, y + 0.67, cap - 0.33, cap])
            box(mid, h, z + 0.141, width, 0.101, 0.093, beam)
        }
      }
      for (let j = 0; j < bays; j++) {
        const x = span * (j / bays - 0.5),
          Z = dist
        const X = x * c + Z * s,
          D = Z * c - x * s
        if (lod === 1) b.box(X, (y + cap) * 0.5, D, 0.38, cap - y + 0.46, 0.38, pillar)
        else {
          b.post(X, (y + cap) * 0.5, D, upper ? 0.359 : 0.436, cap - y + 0.384, pillar)
          b.lathe(
            X,
            y - 0.177,
            D,
            [
              [0.0, 0.364],
              [0.135, 0.362],
              [0.178, 0.291],
              [0.23, 0.263],
              [0.247, 0.239],
            ],
            sand,
            S.Stone,
            16,
          )
          box(x, cap, Z, 0.664, 0.251, 0.618, plank)
          box(x, cap + 0.227, Z + 0.24, 0.268, 0.191, 1.25, beam)
          box(x, cap + 0.2, Z, 1.42, 0.177, 0.235, beam)
          for (const dir of [-1, 1]) {
            box(x + dir * 0.558, cap + 0.336, Z, 0.241, 0.151, 0.318, plank)
            box(x + dir * 0.558, cap + 0.431, Z + 0.176, 0.253, 0.119, 0.632, beam)
          }
          box(x, cap + 0.395, Z + 0.734, 0.412, 0.168, 0.243, plank)
          box(x, cap + 0.499, Z + 0.731, 1.427, 0.187, 0.256, beam)
          if (upper) b.post(X, 6.737, D, 0.388, 0.106, plank)
        }
      }
      for (const H of [cap - 0.173, cap + 0.536]) box(0, H, dist, span + 0.43, 0.237, 0.293, beam)
      if (!lod) {
        box(0, cap - 0.271, dist + 0.169, span, 0.042, 0.046, '#405357')
        box(0, cap + 0.566, dist + 0.79, span + 0.523, 0.201, 0.26, '#604030')
        if (upper) {
          for (let j = 0; j <= bays * 8; j++) {
            const x = span * (j / (bays * 8) - 0.5)
            box(x, 6.047, dist + 0.19, j % 4 ? 0.061 : 0.124, 0.921, 0.078, pillar)
          }
          for (const y of [5.735, 6.352, 6.566])
            box(0, y, dist + 0.18, span + 0.24, 0.108, 0.147, beam)
        } else
          for (let j = 0; j < 3; j++)
            box(0, 0.15 + 0.15 * j, dist + 1.512 - 0.324 * j, 4.74, 0.162, 0.491, sand, S.Stone)
      }
    }
  }
}

export function building(p: Pen | undefined, type: House, lod: Quality) {
  const b = new Joinery()
  if (type === 'gallery') {
    const red = '#762e21'
    eaves(b, 18.06, 6.4, 4, 1.56, 0.002, lod, red)
    b.box(0, 0.02, 0, 18, 0.571, 4.5, '#8b7862', S.Stone)
    if (lod === 2) {
      for (const x of [-7.77, 0, 7.77]) b.box(x, 1.958, 0, 0.416, 3.941, 0.466, red)
      return b.finish()
    }
    for (const sign of [-1, 1]) {
      const z = sign * 1.929
      b.box(0, 3.511, z, 18.04, 0.37, 0.284, red)
      b.box(0, 3.889, z, 18.04, 0.173, 0.274, '#4e2718')
      for (let j = 0; j < 5; j++) {
        const x = (j - 2.5) * 3.6
        if (lod === 1) b.box(x, 1.838, z, 0.288, 3.47, 0.284, red)
        else {
          b.post(x, 1.912, z, 0.337, 3.5, red)
          b.lathe(
            x,
            0.27,
            z,
            [
              [0, 0.294],
              [0.092, 0.294],
              [0.096, 0.254],
              [0.203, 0.18],
            ],
            '#9d8972',
            S.Stone,
            12,
          )
          bracket(b, x, 3.331, z, 0.719, red, sign)
        }
      }
    }
    return b.finish()
  }
  if (type === 'inn') {
    inn(b, lod)
    return b.finish()
  }
  if (['rampart', 'boundary', 'garden'].includes(type)) {
    fence(b, type, lod)
    return b.finish()
  }
  const [w, h, d] = dims[type],
    tall = type === 'upper' || type === 'loft',
    front = type === 'upper' || type === 'front',
    court = type === 'court',
    portal = type === 'portal',
    tower = type === 'canopy',
    domestic = ['home', 'cottage', 'residence', 'workshop'].includes(type),
    modest = type === 'cottage' || type === 'workshop',
    residence = type === 'residence'
  const wood = court
    ? '#883523'
    : type === 'upper'
      ? '#79402a'
      : type === 'front'
        ? '#613921'
        : portal
          ? '#6d3a28'
          : '#63432b'
  const hue =
    type === 'cottage'
      ? '#666158'
      : type === 'workshop'
        ? '#53504b'
        : type === 'upper'
          ? '#494749'
          : type === 'home'
            ? '#575651'
            : court
              ? '#383d3e'
              : roofGray
  const hip = court ? 0.53 : tower ? 0.86 : portal ? 0.49 : residence ? 0.38 : tall ? 0.33 : 0.049
  // Plain houses have lower pitched roofs and restrained eaves, not palace
  // brackets scaled down. These are typological models, not surveyed dwellings.
  const r =
    type === 'cottage'
      ? 1.38
      : type === 'workshop'
        ? 1.5
        : residence
          ? 1.85
          : type === 'home'
            ? 1.65
            : portal
              ? 1.81
              : court
                ? 4.84
                : tower
                  ? 3.12
                  : tall
                    ? 2.73
                    : 2.25
  const over = court ? 3.65 : type === 'cottage' ? 0.78 : type === 'workshop' ? 0.94 : 1.39
  const spanZ = front ? 2.41 : d * 0.44
  eaves(b, w + over * 2, d + over * 2, h, r, hip, lod, wood, hue)
  const bodyD = portal ? 0 : front ? d * 0.71 : d * 0.87
  const back = front ? -0.826 : 0
  const height = h * 0.91
  if (lod === 2) {
    if (!portal) {
      const x = w * 0.5,
        z = d * 0.46
      for (const dir of [-1, 1]) {
        b.quad(
          [-x, -0.43, dir * z],
          [x, -0.43, dir * z],
          [x, h - 0.16, dir * z],
          [-x, h - 0.16, dir * z],
          front ? '#765941' : white,
          S.Lime,
        )
        b.quad(
          [dir * x, -0.43, -z],
          [dir * x, -0.43, z],
          [dir * x, h - 0.16, z],
          [dir * x, h - 0.16, -z],
          white,
          S.Lime,
        )
      }
    } else for (const side of [-1, 1]) b.box(side * w * 0.41, h * 0.5, 0, 1, h, 2, wood)
    return b.finish()
  }
  const n = court ? 7 : residence ? 5 : tower ? 2 : 3
  if (!portal) {
    if (front && !lod) {
      // Masked recesses cast actual shadows in the shop, including behind the shutters.
      b.box(0, 1.856, back - 1.44, w - 0.22, 4.33, bodyD - 2.88, '#483120', S.Plank)
      if (tall) b.box(0, height * 0.5 + 1.975, back, w - 0.22, height - 3.95, bodyD, white, S.Lime)
      for (const q of [-1, 1])
        b.box(q * (w / 2 - 0.21), 1.924, back, 0.212, 4.208, bodyD, white, S.Lime)
      b.box(0, 3.812, back, w - 0.29, 0.38, bodyD, wood)
    } else b.box(0, height * 0.5 - 0.355, back, w - 0.22, height + 0.71, bodyD, white, S.Lime)
    b.box(0, -0.079, back, w + 0.24, 0.896, bodyD + 0.31, '#726958', S.Stone)
    if (domestic) {
      b.box(0, 0.37, back, w + 0.1, 0.36, bodyD + 0.17, '#8a7864', S.Brick)
      b.box(0, 0.574, back, w + 0.16, 0.083, bodyD + 0.22, '#a08a6e', S.Stone)
    }
    b.box(0, h - 0.375, 0, w + 0.24, 0.78, d + 0.136, dark)
    if (tall) {
      eaves(b, w + 1.92, d + 2.84, 4.07, 1.06, 0.06, lod, wood)
      b.box(0, 4.438, back, w + 0.089, 0.241, bodyD + 0.093, wood)
    }
  }
  const colZ = d * 0.5 - 0.1
  for (const side of [-1, 1]) {
    b.box(0, h - 0.452, side * colZ, w + 0.47, 0.31, 0.34, wood)
    if (!lod) {
      b.box(0, h - 0.19, side * (colZ + 0.53), w + 0.81, 0.176, 0.22, wood)
      b.box(0, h - 1.011, side * colZ, w + 0.14, 0.22, 0.29, wood)
    }
  }
  for (let j = 0; j <= n; j++) {
    const x = w * (j / n - 0.5)
    for (const side of [-1, 1]) {
      const z = side * colZ
      if (!lod || portal) b.post(x, h * 0.435, z, court ? 0.59 : 0.274, h * 0.95, wood)
      else if (side === 1) b.box(x, h * 0.435, z, 0.24, h * 0.93, 0.24, wood)
      if (!lod) {
        b.lathe(
          x,
          0,
          z,
          [
            [0.021, 0.25],
            [0.152, 0.25],
            [0.214, 0.191],
            [0.267, 0.168],
          ],
          '#827563',
          S.Stone,
          12,
          court ? 2.28 : 1,
        )
        if (modest) {
          b.box(x, h - 0.55, z, 0.58, 0.18, 0.37, wood)
          b.box(x, h - 0.35, z + side * 0.18, 0.22, 0.16, 0.91, wood)
          b.beam([x, h - 1.09, z], [x, h - 0.31, z + side * 0.58], 0.13, wood)
        } else
          bracket(
            b,
            x,
            h - (court ? 1.51 : 0.99),
            z,
            court ? 1.57 : domestic ? 0.73 : 1,
            wood,
            side,
          )
        if (front && side === 1) {
          b.box(x, 3.08, 3.105, 0.161, 0.221, 2.13, wood)
          b.beam([x, 2.37, 3.84], [x, 3.1, 4.67], 0.095, wood)
        }
      }
    }
    if (j === n || portal) continue
    const bay = w / n,
      mid = x + bay * 0.5,
      z = back + bodyD * 0.5
    for (const level of tall ? [0, 1] : [0]) {
      const base = level ? 4.63 : 0.38,
        ceil = level ? h - 1.17 : tall ? 3.51 : h - (court ? 1.51 : 1.04),
        H = ceil - base
      const full = level || j !== (type === 'workshop' ? 0 : Math.floor(n / 2))
      if (front && !level) {
        b.box(
          mid,
          base + 0.5 * H,
          z + (lod ? 0.047 : -2.823),
          bay - 0.14,
          H,
          0.096,
          '#2a1b13',
          S.Wood,
        )
        if (!lod) {
          b.box(mid, 0.566, -0.06, bay - 0.16, 0.372, 0.64, '#623c25', S.Plank)
          for (let u = 0; u < 4; u++)
            b.box(mid, (u + 0.48) * 0.743 + 0.56, -0.46, bay - 0.16, 0.088, 0.441, wood)
          for (let t = 0; t < 9; t++) {
            const k = t % 3
            b.lathe(
              mid + ((t - k) / 3 - 1) * 0.867,
              0.967 + k * 0.74,
              -0.422,
              [
                [0, 0.089],
                [0.241, 0.187],
                [0.361, 0.162],
                [0.44, 0.083],
                [0.465, 0.114],
                [0.489, 0.108],
              ],
              t % 3 ? '#965b31' : '#71836c',
              S.Ceramic,
              8,
            )
          }
        }
        if (!lod) {
          b.box(mid, 0.29, z + 0.46, bay, 0.42, 0.93, '#765f45', S.Plank)
          for (const k of [-1, 1]) {
            b.box(
              mid + k * (bay * 0.5 - 0.294),
              base + H * 0.5,
              z + 0.144,
              0.53,
              H,
              0.105,
              wood,
              S.Plank,
            )
            b.box(mid + k * (bay * 0.5 - 0.52), base + H * 0.5, z + 0.221, 0.08, H, 0.07, wood)
          }
          b.box(mid, ceil - 0.375, z + 0.16, bay - 0.65, 0.52, 0.086, '#cec2a0', S.Window)
        }
      } else {
        b.box(mid, base + H * 0.49, z + 0.08, bay - 0.26, H * 0.979, 0.14, wood, S.Plank)
        b.box(
          mid,
          base + H * 0.616,
          z + 0.164,
          bay - 0.496,
          H * (full ? 0.535 : 0.412),
          0.09,
          full ? '#977f5d' : '#7d674a',
          S.Window,
        )
        if (!lod) {
          const div = court ? 6 : 4
          for (let m = 0; m <= div; m++)
            b.box(
              mid + (m / div - 0.5) * (bay - 0.28),
              base + H * 0.5,
              z + 0.245,
              0.107,
              H,
              0.086,
              wood,
            )
          for (const t of [0, 0.315, 0.92, 1])
            b.box(mid, base + H * t, z + 0.25, bay - 0.17, 0.087, 0.129, wood)
          if (!full)
            for (const s of [-1, 1])
              b.ball(
                mid + s * 0.128,
                base + 0.5 * H,
                z + 0.275,
                0.115,
                0.115,
                0.092,
                '#a58343',
                S.Brass,
              )
          if (domestic && !full) {
            // Door cheeks, a raised threshold and a shallow lintel reveal remain
            // inside the existing solid footprint; no imaginary walk-through door.
            for (const sign of [-1, 1])
              b.box(
                mid + sign * (bay * 0.5 - 0.16),
                base + H * 0.5,
                z + 0.26,
                0.19,
                H + 0.16,
                0.24,
                dark,
              )
            b.box(mid, base, z + 0.27, bay - 0.05, 0.18, 0.29, '#9a866b', S.Stone)
            b.box(mid, ceil + 0.04, z + 0.26, bay + 0.12, 0.17, 0.27, dark)
          }
        }
      }
    }
  }
  if (!portal) {
    const rear = back - bodyD * 0.506
    // Posts and rails articulate the rear of the compound as seen from the
    // next lane. Keep the larger bays in the middle-distance mesh.
    for (let i = 0; i <= n; i++) {
      const x = w * (i / n - 0.5)
      b.box(x, height * 0.5, rear - 0.05, 0.219, height + 0.12, 0.274, wood)
      if (i === n) continue
      const X = x + w / (n * 2)
      for (const Y of tall ? [2.22, 5.98] : [h * 0.548]) {
        const width = (w / n) * 0.632
        if ((i !== Math.floor(n / 2) || tall) && (Y > 4.5 || front || court || domestic)) {
          b.box(X, Y, rear - 0.087, width, 1.393, 0.148, wood)
          b.box(X, Y, rear - 0.176, width - 0.154, 1.19, 0.086, '#745c3b', S.Window)
          if (!lod)
            for (const k of [-1, 0, 1])
              b.box(X + k * width * 0.215, Y, rear - 0.25, 0.069, 1.281, 0.078, wood)
        }
      }
    }
    for (const yy of tall ? [0.65, 3.563, 4.71, h - 0.97] : [0.61, h - 0.97])
      b.box(0, yy, rear - 0.13, w + 0.09, 0.196, 0.162, wood)
  }
  if (domestic) {
    // Side windows and lime panels are visible between adjoining courtyard
    // wings. Retain their recessed dark/light masses at district distance.
    for (const sign of [-1, 1]) {
      const X = sign * (w * 0.5 - 0.03),
        Y = h * 0.555,
        span = bodyD * (modest ? 0.3 : 0.26)
      for (const side of modest ? [0] : [-1, 1]) {
        const Z = side * bodyD * 0.245
        b.box(X, Y, Z, 0.18, h * 0.36, span + 0.18, wood)
        b.box(X + sign * 0.104, Y, Z, 0.065, h * 0.3, span, '#897355', S.Window)
        if (!lod) {
          for (let k = -2; k <= 2; k++)
            b.box(X + sign * 0.15, Y, Z + k * span * 0.19, 0.087, h * 0.315, 0.055, wood)
          for (const dir of [-1, 1])
            b.box(X + sign * 0.15, Y + dir * h * 0.161, Z, 0.12, 0.075, span + 0.16, wood)
        }
      }
    }
  }
  if (!lod && !portal) {
    for (const q of [-1, 1]) {
      const X = q * (w * 0.5 - 0.041),
        span = bodyD + 0.428
      b.box(X, 0.297, back, 0.195, 0.648, span, '#77614d', S.Brick)
      for (const j of [-1, 0, 1])
        b.box(X + q * 0.071, h * 0.459, back + j * bodyD * 0.488, 0.19, h * 0.923, 0.219, wood)
      for (const y of tall ? [0.661, 3.55, 4.652, h - 1.06] : [0.661, h - 0.967])
        b.box(X + q * 0.083, y, back, 0.244, 0.171, span, wood)
      if (tall || front)
        for (const j of [-1, 1]) {
          const Z = back + j * bodyD * 0.244
          const Y = tall ? 5.87 : 2.46
          b.box(X + q * 0.1, Y, Z, 0.189, 1.69, bodyD * 0.334, wood)
          b.box(X + q * 0.207, Y, Z, 0.086, 1.413, bodyD * 0.314, '#87694b', S.Window)
          for (const k of [-1, 0, 1])
            b.box(X + q * 0.26, Y, Z + k * bodyD * 0.09, 0.103, 1.452, 0.06, wood)
          for (const u of [-1, 1])
            b.box(X + q * 0.263, Y + u * 0.74, Z, 0.164, 0.108, bodyD * 0.362, wood)
        }
    }
  }
  if (!lod && tall) {
    b.box(0, 4.46, 3.4, w + 0.39, 0.22, 1.61, '#60422e', S.Plank)
    rail(b, 0, 4.55, 4.08, w, wood, 6)
  }
  return b.finish()
}

const envelopes = new Map<House, XYZ>()
// Normalized half-width, roof top and half-depth of the actual timber/roof
// template. Reuse this for stretched and rotated instances: a fixed 1.61 m
// padding cannot cover a broad hall's eaves or a tall roof's ceramic finial.
export function buildingEnvelope(type: House): XYZ {
  const cached = envelopes.get(type)
  if (cached) return cached
  const shape = building(undefined, type, 0)
  shape.computeBoundingBox()
  const { min, max } = shape.boundingBox!,
    [w, h, d] = dims[type]
  const envelope: XYZ = [
    Math.max(Math.abs(min.x), Math.abs(max.x)) / w,
    max.y / h,
    Math.max(Math.abs(min.z), Math.abs(max.z)) / d,
  ]
  shape.dispose()
  envelopes.set(type, envelope)
  return envelope
}
