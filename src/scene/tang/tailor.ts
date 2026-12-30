import * as T from 'three'
import { Joinery, Surface as S, type XYZ } from './joinery'
import profiles from './profiles.json'
import { randomSource } from '../geometry'

// The only imported anatomical parts are CC0 heads and a single hand. Each
// outfit is cut over a fitted section; cloth folds follow its taper and drape.
type MeshData = { v: string; f: string }
const pi = Math.PI,
  tau = pi * 2
const dark = '#281e1c',
  bronze = '#c69754',
  skin = '#c58962',
  cloth = '#f6efe4',
  chalk = '#ead8b8',
  black = '#222022',
  hide = '#51301f'
const decoded = new Map<MeshData, T.BufferGeometry>()
function read(model: MeshData) {
  const prior = decoded.get(model)
  if (prior) return prior
  const b = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)).buffer
  const v = new Int16Array(b(model.v)),
    f = new Uint16Array(b(model.f))
  const mesh = new T.BufferGeometry()
  const pos = [],
    uv = []
  for (let j = 0; j < v.length; j += 5) {
    pos.push(v[j] / 85000, v[j + 1] / 85000, v[j + 2] / 85000)
    uv.push(v[j + 3] / 30000, v[j + 4] / 30000)
  }
  mesh.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  mesh.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  mesh.setIndex(new T.Uint16BufferAttribute(f, 1))
  decoded.set(model, mesh)
  return mesh
}

export class Pattern extends Joinery {
  private rig: number[] = []
  constructor(readonly close: boolean) {
    super()
  }
  mark(part: number) {
    for (let j = this.rig.length / 3; j < this.vertexCount; j++) this.rig.push(part, 0, 0)
  }
  silk(part: number, columns: number, rows: number) {
    // Preserve the warp/weft coordinates as the cloth flows around the elbow.
    for (let j = 0; j <= rows; j++)
      for (let i = 0; i <= columns; i++) this.rig.push(part, i / columns, j / rows)
    if (this.rig.length !== 3 * this.vertexCount) throw Error('Unbound stole')
  }
  face(data: MeshData, i: number, y: number) {
    const m = read(data),
      uv = m.getAttribute('uv')
    this.form(m, 0, y, 0.021, 1, 1, 1, cloth, S.Face)
    for (let j = 0; j < uv.count; j++)
      this.rig.push(1, ((i % 2) + uv.getX(j)) * 0.5, (1 - Math.floor(i / 2) + uv.getY(j)) * 0.5)
  }
  result() {
    this.mark(0)
    const g = this.finish()
    g.setAttribute('rig', new T.Float32BufferAttribute(this.rig, 3))
    return g
  }
}
type Ring = [number, number, number, number?]
export type Role = 'official' | 'skirt' | 'porter' | 'trader' | 'elder' | 'shawl' | 'guard'
const faceType: Record<Role, number> = {
  official: 0,
  skirt: 1,
  porter: 0,
  trader: 3,
  elder: 2,
  shawl: 1,
  guard: 0,
}
const longSkirt = (role: Role) => role === 'skirt' || role === 'shawl'
// Project facial details onto the active profile, including the older and
// longer-jawed variants. A fixed plane leaves brows floating or buried.
function contour(mesh: T.BufferGeometry) {
  const vert = mesh.getAttribute('position'),
    idx = mesh.index!.array
  return (x: number, y: number) => {
    let z = 0.031
    for (let j = 0; j < idx.length; j += 3) {
      const A = idx[j],
        B = idx[j + 1],
        C = idx[j + 2]
      const x0 = vert.getX(A),
        y0 = vert.getY(A)
      const dx = vert.getX(B) - x0,
        dy = vert.getY(B) - y0
      const ex = vert.getX(C) - x0,
        ey = vert.getY(C) - y0
      const det = dx * ey - ex * dy
      if (Math.abs(det) < 1e-11) continue
      const u = ((x - x0) * ey - (y - y0) * ex) / det,
        v = (dx * (y - y0) - dy * (x - x0)) / det
      if (u < -0.0001 || v < -0.0001 || u + v > 1.0001) continue
      z = Math.max(z, (1 - u - v) * vert.getZ(A) + u * vert.getZ(B) + v * vert.getZ(C))
    }
    return z + 0.021
  }
}
function head(b: Pattern, role: Role) {
  const m = faceType[role],
    data = profiles.faces[m]
  const woman = longSkirt(role),
    gray = role === 'elder',
    foreign = role === 'trader',
    work = role === 'porter'
  const Y = 1.564,
    fore = 0.021,
    lock = gray ? '#4c4239' : '#211916'
  b.face(b.close ? data.head : data.far, m, Y)
  const depth = contour(read(data.head))
  const facePoint = (x: number, y: number, delta = 0.0015): XYZ => [x, Y + y, depth(x, y) + delta]
  b.lathe(
    0,
    1.396,
    0.001,
    [
      [0, 0.074],
      [0.019, 0.062],
      [0.067, 0.052],
      [0.096, 0.053],
      [0.13, 0.054],
      [0.151, 0.055],
    ],
    skin,
    S.Flesh,
    b.close ? 18 : 7,
  )
  if (b.close) {
    const [eye, , z] = data.eye
    for (const dir of [-1, 1]) {
      const x = dir * eye,
        Z = fore + z
      b.ball(x, Y, Z, 0.0256, 0.0241, 0.0264, '#b7a895', S.Detail)
      b.ball(x, Y + 0.0003, Z + 0.0121, 0.0112, 0.0115, 0.0038, '#281914', S.Detail)
      b.ball(x, Y + 0.0007, Z + 0.0138, 0.0056, 0.0061, 0.0013, '#0f0e0c', S.Detail)
      b.ball(x + 0.0011, Y + 0.0024, Z + 0.01463, 0.00151, 0.00127, 0.0009, '#f6ddbb', S.Detail)
      const root = dir * (eye - 0.0131)
      for (let i = 0; i < 18; i++) {
        const t = i / 17,
          X = root + dir * 0.028 * t
        const y = 0.00007 + 0.00411 * Math.sin(t * pi)
        b.grid(
          1,
          3,
          (a, v) =>
            facePoint(
              X + dir * (0.0022 * t * v + 0.00041 * a),
              y + 0.00247 * v,
              0.00044 + v * 0.00126,
            ),
          lock,
          S.Hair,
        )
      }
      // Brows, side hair and an ear ornament remain three-dimensional at close range.
      b.grid(
        18,
        4,
        (u, v) => {
          const X = dir * (0.0107 + u * (woman ? 0.036 : 0.043))
          const y =
            0.0122 +
            0.0053 * Math.sin(pi * 0.91 * u) +
            0.0034 * u +
            (v - 0.5) * (woman ? 0.0042 : 0.0065) * (0.29 + 0.71 * Math.sin(pi * u ** 0.711))
          return facePoint(X, y, 0.0016 + 0.0004 * Math.sin(u * 22))
        },
        gray ? '#5f4d3e' : woman ? '#4c332a' : '#38231c',
        S.Hair,
      )
      if (woman)
        b.grid(
          10,
          1,
          (u, v) =>
            facePoint(
              dir * (0.019 + u * 0.022),
              0.002 + 0.0037 * Math.sin(u * pi) + v * 0.00088,
              0.00089,
            ),
          '#5a3323',
          S.Hair,
        )
      b.grid(
        6,
        6,
        (u, v) => [
          dir * (0.068 + 0.0062 * Math.sin(u * pi)),
          Y + 0.071 - v * 0.093 - 0.012 * Math.cos(pi * u),
          fore + 0.021 + 0.029 * u - 0.014 * v,
        ],
        lock,
        S.Hair,
      )
      if (woman) {
        b.ball(dir * 0.077, Y - 0.032, 0.021, 0.012, 0.016, 0.011, bronze, S.Brass)
        b.ball(dir * 0.078, Y - 0.047, 0.022, 0.009, 0.016, 0.009, chalk, S.Ceramic)
      }
    }
  }
  // A vermilion ornament on the dressed-up shawl figure only. Mounted
  // in face space so its edges turn with the curvature above the brow.
  if (b.close && role === 'shawl') {
    for (let i = 0; i < 3; i++) {
      const a = (i - 1) * 1.017,
        dy = i === 1 ? 0.012 : 0.009
      b.grid(
        6,
        8,
        (u, v) => {
          const w = (u - 0.5) * 0.0064 * Math.sin(v * pi) ** 0.72
          return facePoint(
            Math.sin(a) * v * dy + w * Math.cos(a),
            0.024 + Math.cos(a) * v * dy - w * Math.sin(a),
            0.0013,
          )
        },
        i === 1 ? '#a22a14' : '#ad3822',
        S.Detail,
      )
    }
    b.grid(
      12,
      2,
      (u, v) =>
        facePoint(0.0012 * v * Math.cos(u * tau), 0.021 + 0.0012 * v * Math.sin(u * tau), 0.0014),
      '#9b2a15',
      S.Detail,
    )
  }
  const hair = (u: number, v: number): XYZ => {
    const a = u * tau,
      front = Math.cos(a)
    const phi = 0.025 + v * (1.68 - 0.966 * front)
    const rib = b.close ? 0.0016 * Math.sin(a * 24 - v * 6) : 0
    return [
      Math.sin(a) * Math.sin(phi) * (0.089 + rib),
      Y + 0.121 * Math.cos(phi) + 0.006,
      0.01 + front * (0.117 + rib) * Math.sin(phi),
    ]
  }
  b.grid(b.close ? 42 : 12, b.close ? 16 : 5, hair, lock, S.Hair)
  if (b.close) {
    const r = randomSource(1142 + m)
    for (let j = 0; j < (woman ? 131 : 62); j++) {
      const u = r(),
        root = (woman ? 0.123 : 0.45) + r() * 0.21
      const end = 0.921 + r() * 0.11
      const drift = r() * 0.026
      b.grid(
        1,
        8,
        (l, v) => {
          const [x, y, z] = hair(u + drift * (1 - v) + l * 0.00166, root + (end - root) * v)
          const scale = 1.008 + 0.013 * Math.sin(v * pi)
          return [x * scale, Y + (y - Y) * scale, z * scale]
        },
        gray ? '#756456' : j % 5 ? '#241b18' : '#4a362b',
        S.Hair,
      )
    }
  }
  if (woman) {
    b.ball(0, Y + 0.095, -0.034, 0.186, 0.121, 0.206, lock, S.Hair)
    if (role === 'shawl') {
      b.ball(0.017, Y + 0.167, -0.044, 0.105, 0.141, 0.127, lock, S.Hair)
      b.ball(-0.019, Y + 0.158, -0.056, 0.094, 0.121, 0.136, lock, S.Hair)
    } else b.ball(-0.016, Y + 0.158, -0.031, 0.148, 0.084, 0.177, lock, S.Hair)
    if (b.close) {
      b.beam([-0.119, Y + 0.144, -0.015], [0.117, Y + 0.168, -0.021], 0.0047, bronze, S.Brass, true)
      for (let i = 0; i < 6; i++)
        b.ball(
          -0.085 + Math.cos((i * pi) / 3) * 0.012,
          Y + 0.143 + Math.sin((i * pi) / 3) * 0.011,
          0.028,
          0.018,
          0.018,
          0.014,
          role === 'skirt' ? '#bc4b33' : '#d5af61',
          S.Border,
        )
      b.ball(-0.085, Y + 0.143, 0.037, 0.013, 0.013, 0.01, bronze, S.Brass)
      for (let j = 0; j < 9; j++)
        b.grid(
          14,
          1,
          (u, v) => {
            const [x, y, z] = hair(0.753 + j * 0.054 + v * 0.002, 0.23 + u * 0.71)
            return [x * 1.013, Y + (y - Y) * 1.027, z * 1.029]
          },
          '#473530',
          S.Hair,
        )
    }
  } else if (foreign) {
    b.grid(
      b.close ? 23 : 10,
      10,
      (u, v) => {
        const a = u * tau
        return [
          0.1 * Math.sin(a) * (1 - v * 0.51) - 0.038 * v * v,
          Y + 0.047 + 0.148 * v + 0.01 * Math.sin(a),
          0.005 + 0.128 * Math.cos(a) * (1 - v * 0.499) - 0.043 * v,
        ]
      },
      '#7e4020',
      S.Border,
    )
    b.ball(-0.038, Y + 0.193, -0.038, 0.11, 0.048, 0.126, '#71331a', S.Border)
    b.grid(
      b.close ? 36 : 16,
      6,
      (u, v) => {
        const a = u * tau
        return [
          0.109 * Math.sin(a) * (1 + 0.026 * Math.sin(pi * v)),
          Y + 0.044 + v * 0.036,
          0.007 + 0.136 * Math.cos(a),
        ]
      },
      '#a67c49',
      S.Leather,
    )
  } else {
    const c = work ? '#84725c' : black
    b.grid(
      b.close ? 32 : 11,
      8,
      (u, v) => {
        const a = u * tau,
          shape = work ? 1 - 0.219 * v : 1 - 0.137 * v + 0.064 * Math.sin(v * 3.14)
        return [
          Math.sin(a) * 0.095 * shape,
          Y +
            0.053 +
            0.096 * v -
            0.016 * (1 - Math.cos(a)) +
            0.008 * Math.sin(2 * a) +
            0.0031 * Math.sin(a * 7 + v * 1.62),
          0.008 + (0.119 + 0.0031 * Math.cos(a * 8 + v * 2.64)) * Math.cos(a) * shape - 0.03 * v,
        ]
      },
      c,
      S.Linen,
    )
    b.ball(0, Y + 0.127, -0.027, 0.174, 0.084, 0.19, c, S.Linen)
    if (b.close)
      for (let j = 0; j < 3; j++)
        b.grid(
          38,
          4,
          (u, v) => {
            const a = u * tau,
              h = 0.011 + j * 0.016 + 0.021 * v + 0.008 * Math.sin(a * 2 + j * 2)
            const f = 1.014 + 0.018 * Math.sin(pi * v)
            return [
              Math.sin(a) * 0.095 * f,
              Y + 0.049 + h - 0.016 * (1 - Math.cos(a)),
              0.008 + 0.119 * Math.cos(a) * f - h * 0.318,
            ]
          },
          work ? '#907b5d' : '#28252b',
          S.Linen,
        )
    if (!work) b.ball(0, Y + 0.139, -0.065, 0.107, 0.102, 0.138, c, S.Hair)
    for (const dir of [-1, 1]) {
      b.grid(
        b.close ? 4 : 1,
        7,
        (u, v) => [
          dir * (0.018 + 0.107 * v + 0.017 * Math.sin(5 * v)),
          Y + 0.091 - (work ? 0.17 : 0.118) * v + u * 0.04 - 0.014 * Math.sin(v * 3),
          -0.083 - 0.079 * v + 0.029 * Math.sin(v * 5) + 0.011 * u,
        ],
        c,
        S.Linen,
      )
    }
  }
  if (foreign || gray || role === 'official') {
    const beard = gray ? '#62564a' : lock,
      wide = gray ? 0.031 : 0.055
    for (const dir of [-1, 1]) {
      // The moustache meets the upper lip. A tapered under-chin section
      // reaches below the collar on older figures.
      const mouth = gray || foreign ? -0.062 : -0.055
      b.grid(
        b.close ? 19 : 6,
        5,
        (u, v) =>
          facePoint(
            dir * (0.0017 + u * (foreign ? 0.041 : 0.034)),
            mouth + 0.006 - 0.023 * u ** 1.73 - (0.0095 + 0.004 * Math.sin(3.14 * u)) * v,
            0.0027 + 0.0021 * Math.sin(pi * v),
          ),
        beard,
        S.Hair,
      )
    }
    if (foreign || gray)
      for (const dir of [-1, 1])
        b.grid(
          b.close ? 20 : 6,
          9,
          (u, v) => {
            const hairline =
              0.0026 * Math.sin(23 * u) +
              0.0023 * Math.sin(u * 41 + dir) +
              0.0036 * Math.cos(11 * v)
            const x = dir * (0.02 + u * 0.045 + 0.0049 * v * Math.sin(pi * u))
            const y = -0.081 + 0.064 * u ** 1.3 - (0.035 + 0.012 * Math.sin(u * pi)) * v + hairline
            return facePoint(
              x,
              Math.max(-0.11, y),
              0.0019 + 0.0036 * Math.sin(pi * v) + 0.0019 * Math.sin(41 * u),
            )
          },
          beard,
          S.Hair,
        )
    b.grid(
      b.close ? 31 : 9,
      11,
      (u, v) => {
        const a = (u - 0.5) * 2.88
        const length = gray ? 0.149 : foreign ? 0.082 : 0.063
        const X = Math.sin(a) * (wide * (1 - v * 0.638) + 0.001 * Math.sin(v * 8))
        const y = (gray || foreign ? -0.091 : -0.081) - v * length + 0.012 * (1 - Math.cos(a))
        const z =
          depth(X, Math.max(y, gray || foreign ? -0.1 : -0.091)) + (foreign || gray ? 0.004 : 0.008)
        return [
          X,
          Y + y,
          z + 0.005 + 0.004 * Math.sin(82 * u) - v * v * (gray || foreign ? 0.033 : 0.015),
        ]
      },
      beard,
      S.Hair,
    )
    if (b.close) {
      const r = randomSource(21461 + m)
      for (let j = 0; j < 111; j++) {
        const a = (r() - 0.5) * 2.83,
          s = Math.sin(a)
        const root = s * wide,
          z = depth(root, gray || foreign ? -0.097 : -0.089)
        const length = (gray ? 0.156 : foreign ? 0.089 : 0.064) * (0.76 + r() * 0.36)
        const step = r() * 0.012
        b.grid(
          1,
          9,
          (u, v) => {
            const X =
              root * (0.996 - 0.649 * v) +
              0.00157 * u * (1 - v) +
              0.0023 * Math.sin(v * 7 + a * 5) +
              step * v
            return [
              X,
              Y + (gray || foreign ? -0.093 : -0.082) + 0.012 * (1 - Math.cos(a)) - v * length,
              z + 0.016 + step * 0.38 + 0.003 * Math.cos(v * 6.6) - v * v * (gray ? 0.033 : 0.018),
            ]
          },
          gray ? (j % 3 ? '#56483d' : '#8b7864') : j % 7 ? '#291d19' : '#503728',
          S.Hair,
        )
      }
    }
  }
  b.mark(1)
}

function garment(
  b: Pattern,
  profile: Ring[],
  tint: string,
  s: S,
  creases: number,
  depth: number,
  shift = 0,
) {
  const count = b.close ? Math.max(42, creases * 4) : 16
  b.grid(
    count,
    profile.length - 1,
    (u, v) => {
      const theta = u * tau
      const [y, w, d, cz = 0] = profile[Math.round(v * (profile.length - 1))]
      const fold = Math.sin(theta * creases + shift + v * 0.79 + 0.22 * Math.sin(theta * 5))
      const tuck =
        creases === 11 ? 0.0031 * Math.cos(62 * y + 3.4 * Math.sin(3 * theta) + v * 0.174) : 0
      const ripple =
        tuck +
        depth *
          (0.31 + 0.69 * (1 - v)) *
          (fold + 0.56 * Math.sin((creases * 2 + 1) * theta + 0.67 * v))
      return [
        Math.sin(theta) * (w + ripple),
        y + depth * (1 - v) * Math.sin(6 * theta),
        Math.cos(theta) * (d + ripple) + cz,
      ]
    },
    tint,
    s,
    (u, v) => 0.808 + 0.193 * v - 0.076 * Math.sin(tau * u * creases + v),
  )
}
// The open MakeHuman hand is useful on horseback. On foot the last three
// fingers curl progressively towards the palm. Retain the unmodified wrist
// shared with the sleeve, and the separate thumb on the front side.
let relaxed: T.BufferGeometry | undefined
function relaxedHand() {
  if (relaxed) return relaxed
  const g = read(profiles.hand).clone(),
    v = g.getAttribute('position')
  for (let i = 0; i < v.count; i++) {
    const x = v.getX(i),
      y = v.getY(i),
      z = v.getZ(i)
    const thumb = T.MathUtils.smoothstep(z, 0.039, 0.057)
    const curl = 1 - T.MathUtils.smoothstep(z, -0.054, 0.042)
    const d = Math.max(0, -y - 0.103 + 0.018 * curl)
    const t = d * (7.8 + 10.31 * curl)
    const palm = 1 - T.MathUtils.smoothstep(y, -0.092, -0.027)
    v.setXYZ(
      i,
      x - 0.51 * d * Math.sin(t) * (1 - thumb) + 0.012 * thumb * palm,
      y + d * (1 - Math.cos(t)) * 0.49,
      (z - 0.003) * (1 - 0.316 * palm) + 0.003,
    )
  }
  return (relaxed = g)
}

function sleeve(b: Pattern, dir: number, role: Role, riding = false) {
  const woman = longSkirt(role),
    slim = riding || role === 'trader' || role === 'porter' || role === 'guard'
  const k = slim ? 0.781 : woman ? 0.941 : 1
  const cut: [number, number, number, number][] = [
    [0.101, 1.387, 0, 0.024],
    [0.134, 1.366, 0.001, 0.05],
    [0.157, 1.329, 0.003, 0.067],
    [0.175, 1.3, 0.002, 0.076],
    [0.188, 1.246, -0.002, 0.076],
    [0.201, 1.164, 0.006, 0.082],
    [0.214, 1.115, 0.018, 0.087],
    [0.219, 1.075, 0.031, 0.082],
    [0.24, 1.018, 0.053, 0.106],
    [0.239, 0.949, 0.084, 0.091],
    [0.229, 0.898, 0.109, 0.089],
    [0.224, 0.863, 0.116, 0.086],
  ]
  const coord = (u: number, v: number): XYZ => {
    const t = v * (cut.length - 1),
      i = Math.min(cut.length - 2, Math.floor(t))
    // Interpolate the armhole, elbow and cuff in section, avoiding rings
    // of straight cone segments under the moving outer layer.
    const [x, y, z, r] = cut[i].map((a, j) => {
      const f = t - i,
        prev = cut[Math.max(i - 1, 0)][j],
        next = cut[i + 1][j],
        end = cut[Math.min(i + 2, cut.length - 1)][j]
      return (
        a +
        0.5 *
          f *
          (next -
            prev +
            f * (2 * prev - 5 * a + 4 * next - end + f * (3 * (a - next) + end - prev)))
      )
    })
    const a = u * tau
    const compression = Math.exp(-((v - 0.551) ** 2) * 82)
    const rad =
      r * k +
      (b.close
        ? (0.46 + 0.54 * Math.min(1, v * 3.17)) *
          (0.0063 * Math.cos(7 * a + v * 2.4) +
            0.0038 * Math.sin(27 * v + a) +
            (0.0092 * compression + 0.0027) * Math.cos(51 * v + a * 3.7))
        : 0)
    return [
      dir * (x + rad * Math.cos(a)),
      y + Math.sin(a) * v * rad * 0.39 - 0.044 * Math.cos(a) * (1 - v),
      z + Math.sin(a) * rad * (1 + v * 0.15),
    ]
  }
  b.grid(
    b.close ? 30 : 12,
    b.close ? 34 : 12,
    coord,
    cloth,
    S.Coat,
    (u, v) => 0.82 + 0.185 * Math.cos(u * tau) - 0.052 * Math.cos(35 * v),
  )
  b.grid(
    b.close ? 22 : 8,
    2,
    (u, v) => {
      const [x, y, z] = coord(u, 0.931 + v * 0.068)
      return [x + 0.0025 * dir * Math.cos(tau * u), y - 0.001, z + 0.0025 * Math.sin(tau * u)]
    },
    chalk,
    S.Border,
  )
  b.grid(
    b.close ? 22 : 8,
    1,
    (u, v) => {
      const [x, y, z] = coord(u, 1)
      return [x * (1 - v) + dir * 0.221 * v, y, 0.116 * v + (1 - v) * z]
    },
    '#472f21',
    S.Leather,
  )
  if (b.close)
    b.form(
      riding ? read(profiles.hand) : relaxedHand(),
      dir * 0.222,
      0.884,
      0.117,
      dir * 0.896,
      0.917,
      0.896,
      skin,
      S.Flesh,
      dir * 0.21,
      -0.361,
      dir * 0.058,
    )
  else b.ball(0.219 * dir, 0.816, 0.142, 0.062, 0.152, 0.086, skin, S.Flesh)
  b.mark(dir > 0 ? 3 : 4)
}
function chaussure(b: Pattern, dir: number, role: Role) {
  const d = dir * 0.093,
    woman = longSkirt(role)
  const color = woman ? '#723422' : role === 'porter' ? '#735b40' : '#362620'
  if (!woman && role !== 'official' && role !== 'elder' && role !== 'trader')
    b.lathe(
      d,
      0,
      -0.006,
      [
        [0.129, 0.051],
        [0.266, 0.053],
        [0.436, 0.064],
        [0.505, 0.084],
        [0.635, 0.079],
        [0.746, 0.085],
        [0.838, 0.068],
      ],
      '#695949',
      S.Leather,
      b.close ? 15 : 7,
    )
  b.lathe(
    d,
    0.009,
    0,
    [
      [0.072, 0.06],
      [0.137, 0.058],
      [0.204, 0.054],
      [0.263, 0.062],
      [0.326, 0.064],
      [0.386, 0.069],
      [0.392, 0.068],
    ],
    color,
    S.Leather,
    b.close ? 15 : 7,
  )
  const pts: Ring[] = [
    [-0.098, 0.017, 0.022],
    [-0.072, 0.058, 0.106],
    [-0.009, 0.061, 0.157],
    [0.056, 0.064, 0.12],
    [0.133, 0.062, 0.083],
    [0.176, 0.041, 0.064],
    [0.19, 0.011, 0.047],
  ]
  b.grid(
    b.close ? 14 : 7,
    pts.length - 1,
    (u, v) => {
      const [z, w, h] = pts[Math.round(v * (pts.length - 1))]
      const a = u * tau
      return [
        d + Math.sin(a) * w + dir * z * 0.097,
        0.014 + h * (0.52 + 0.5 * Math.cos(a)) + 0.021 * Math.pow(v, 6),
        z,
      ]
    },
    color,
    S.Leather,
  )
  if (b.close) {
    b.grid(
      12,
      2,
      (u, v) => [
        d + Math.sin(tau * u) * 0.067 + dir * 0.007,
        0.015 + v * 0.022,
        0.039 + 0.14 * Math.cos(tau * u),
      ],
      dark,
      S.Leather,
    )
    for (const t of [0.161, 0.364])
      b.lathe(
        d,
        t,
        0,
        [
          [0, t > 0.3 ? 0.073 : 0.058],
          [0.009, t > 0.3 ? 0.078 : 0.062],
          [0.019, t > 0.3 ? 0.073 : 0.059],
        ],
        '#755639',
        S.Leather,
        13,
      )
  }
  b.mark(dir > 0 ? 5 : 6)
}
function robes(b: Pattern, role: Role) {
  const woman = longSkirt(role),
    short = role === 'porter',
    officer = role === 'guard',
    foreigner = role === 'trader'
  const bottom = woman ? 0.061 : short ? 0.571 : officer ? 0.424 : 0.27
  const w = woman ? 0.304 : short ? 0.213 : 0.244,
    d = woman ? 0.269 : short ? 0.178 : 0.227
  const band = woman ? 1.211 : 1.021
  const bust = woman ? 0.153 : 0.169
  const rings: Ring[] = [
    [bottom, w, d],
    [bottom + 0.044, w * 0.989, d * 0.991],
    [bottom + 0.116, w * 0.968, d * 0.951],
    [bottom + (band - bottom) * 0.424, w * 0.894, d * 0.872],
    [bottom + (band - bottom) * 0.661, 0.218, 0.177],
    [bottom + (band - bottom) * 0.739, 0.206, 0.17],
    [band - 0.074, 0.177, 0.141],
    [band - 0.053, 0.165, 0.132],
    [band, 0.158, 0.127],
  ]
  garment(b, rings, cloth, woman ? S.Drape : S.Coat, woman ? 20 : 13, woman ? 0.016 : 0.009)
  if (b.close) {
    garment(
      b,
      [
        [bottom + 0.021, w + 0.003, d + 0.003],
        [bottom + 0.044, w + 0.002, d + 0.003],
      ],
      chalk,
      S.Border,
      woman ? 20 : 13,
      woman ? 0.016 : 0.01,
    )
    // Wrap edge and longitudinal pleats.
    if (!woman)
      b.grid(
        2,
        8,
        (u, v) => [
          0.101 + 0.021 * u - 0.042 * v,
          bottom + (band - bottom) * v,
          (1 - v) * 0.192 + 0.127 * v - 0.036 * Math.sin(v * 2),
        ],
        '#c8af86',
        S.Border,
      )
  }
  b.mark(2)
  const top: Ring[] = [
    [1.003, 0.151, 0.128],
    [1.054, 0.167, 0.136],
    [1.077, 0.167, 0.132],
    [1.088, 0.161, 0.126],
    [1.116, 0.161, 0.127],
    [1.159, bust, 0.12],
    [1.192, bust + 0.006, 0.126, 0.005],
    [1.233, bust + 0.011, 0.132, 0.004],
    [1.25, bust + 0.015, 0.136, 0.003],
    [1.288, bust + 0.011, 0.133, 0.001],
    [1.311, bust + 0.017, 0.125],
    [1.347, 0.188, 0.114],
    [1.367, 0.174, 0.104],
    [1.388, 0.139, 0.091],
    [1.397, 0.119, 0.087],
    [1.416, 0.071, 0.069],
    [1.428, 0.057, 0.054],
    [1.432, 0.049, 0.046],
  ]
  garment(b, woman ? top.slice(6) : top, cloth, S.Coat, 11, 0.006, 0.7)
  // A waist sash is tied above the skirt. Narrow belts on round-neck robes
  // retain leather backing, bronze plates and a suspended pouch.
  garment(
    b,
    [
      [band - 0.052, 0.188, 0.155],
      [band - 0.044, 0.19, 0.158],
      [band - 0.018, 0.185, 0.154],
      [band + 0.011, 0.184, 0.154],
      [band + 0.021, 0.19, 0.157],
      [band + 0.032, 0.187, 0.155],
      [band + 0.033, 0.157, 0.126],
    ],
    woman ? cloth : hide,
    woman ? S.Border : S.Leather,
    12,
    0.002,
  )
  if (woman) {
    b.ball(0.057, band, 0.153, 0.056, 0.043, 0.044, '#d49b53', S.Border)
    for (const dir of [-1, 1]) {
      b.grid(
        4,
        11,
        (u, v) => [
          0.052 + (u - 0.5) * 0.045 + dir * (v * 0.041 + 0.031 * Math.sin(v * 4.7)),
          band - v * (0.483 + dir * 0.114),
          0.165 + v * 0.079 + 0.013 * Math.sin(v * 8.6 + dir),
        ],
        chalk,
        S.Border,
      )
    }
  } else if (b.close) {
    for (let i = 0; i < 9; i++) {
      const t = (i * pi) / 8 - pi / 2
      b.box(
        0.192 * Math.sin(t),
        band - 0.012,
        0.161 * Math.cos(t),
        i === 4 ? 0.07 : 0.025,
        0.037,
        0.009,
        bronze,
        S.Brass,
        t,
      )
    }
    b.beam([0.144, 1.036, 0.077], [0.172, 0.919, 0.119], 0.016, hide, S.Leather)
    b.ball(0.176, 0.873, 0.107, 0.105, 0.134, 0.127, '#5d3b2b', S.Leather)
    b.box(0.173, 0.904, 0.155, 0.092, 0.042, 0.032, hide, S.Leather)
    b.ball(0.175, 0.884, 0.172, 0.017, 0.022, 0.015, bronze, S.Brass)
  }
  if (woman || short || foreigner) {
    // One lapel disappears beneath the other where they meet the neck.
    // Project the edges over the same chest sections as the tunic.
    const surface = (x: number, y: number) => {
      let k = 1
      while (k < top.length - 1 && top[k][0] < y) k++
      const lo = top[k - 1],
        hi = top[k],
        q = Math.max(0, Math.min(1, (y - lo[0]) / (hi[0] - lo[0])))
      const w = lo[1] * (1 - q) + hi[1] * q,
        depth = lo[2] * (1 - q) + hi[2] * q
      return (
        depth * Math.sqrt(Math.max(0.006, 1 - (x / w) ** 2)) +
        (lo[3] ?? 0) * (1 - q) +
        (hi[3] ?? 0) * q
      )
    }
    for (const dir of [-1, 1]) {
      const open = dir > 0
      const start = 0.059
      const edge = foreigner ? 0.064 : woman ? 0.032 : 0.037
      const length = open ? (woman ? 0.183 : 0.344) : 0.083
      const lowX = open ? (woman ? -0.094 : -0.148) : 0.005
      const at = (u: number, v: number): XYZ => {
        const x =
          dir * start * (1 - v) + lowX * v + dir * ((u - 0.46) * edge + 0.009 * Math.sin(v * pi))
        const y = 1.416 - v * length - 0.007 * u
        const z = surface(x, y) + 0.0085 + (open ? 0.009 : 0) + 0.004 * Math.sin(u * pi)
        return [x, y, z]
      }
      b.grid(b.close ? 9 : 4, b.close ? 24 : 9, at, foreigner ? '#c49a54' : chalk, S.Border)
      if (b.close)
        for (const side of [0.091, 0.911]) {
          b.grid(
            2,
            22,
            (u, v) => {
              const [x, y, z] = at(side + u * 0.052, v)
              return [x, y, z + 0.0012]
            },
            foreigner ? '#c48e4f' : '#b89872',
            S.Linen,
          )
        }
    }
  } else {
    garment(
      b,
      [
        [1.392, 0.09, 0.085],
        [1.403, 0.087, 0.08],
        [1.422, 0.078, 0.074],
        [1.435, 0.076, 0.069],
      ],
      chalk,
      S.Border,
      4,
      0.002,
    )
    if (b.close)
      for (let i = 0; i < 3; i++)
        b.ball(-0.081 - i * 0.015, 1.389 - i * 0.027, 0.103, 0.012, 0.012, 0.013, bronze, S.Brass)
  }
  if (woman) {
    // Pibo wraps the back of the shoulders and hangs differently at each arm.
    b.grid(
      b.close ? 36 : 10,
      8,
      (u, v) => {
        const t = (u - 0.5) * pi
        const c = Math.cos(t),
          fold = 0.009 * Math.sin(13 * v + 0.747 * Math.sin(t * 3))
        return [
          (0.198 - 0.093 * v + fold) * Math.sin(t),
          1.329 + 0.067 * v - 0.164 * c + fold,
          -0.149 * c - 0.061 + fold,
        ]
      },
      cloth,
      S.Border,
    )
    b.mark(0)
    for (const dir of [-1, 1]) {
      // A centripetal spline interpolates the pinned sections of soft silk.
      // Sample by distance, so a mid-air fold is as smooth as one at the neck.
      const path = new T.CatmullRomCurve3(
        [
          [0.152, 1.377, -0.073],
          [0.152, 1.398, -0.015],
          [0.161, 1.383, 0.056],
          [0.18, 1.333, 0.107],
          [0.207, 1.242, 0.128],
          [0.219, 1.15, 0.153],
          [0.243, 1.082, 0.173],
          [0.281, 1.027, 0.203],
          [0.318, 0.975, 0.217],
          [0.314, 0.901, 0.215],
          [0.316, 0.781, 0.225],
          [0.301, 0.647, 0.236],
          [0.304, 0.488, 0.252],
          [0.274, dir === 1 ? 0.313 : 0.403, 0.285],
        ].map((p) => new T.Vector3(...p)),
      )
      const width = b.close ? 20 : 5
      const rows = b.close ? 58 : 15
      const line = Array.from({ length: rows + 1 }, (_, j) => path.getPointAt(j / rows))
      b.grid(
        width,
        rows,
        (u, v) => {
          const { x, y, z } = line[Math.round(v * rows)]
          const drape = T.MathUtils.smoothstep(v, 0.37, 0.86)
          const cross = (u - 0.5) * (0.105 + 0.034 * drape)
          const twist = -0.42 * Math.sin(v * 9 + dir) + 0.18 * dir * drape
          const curl =
            0.011 * Math.sin(14.8 * u - 4.63 * v + 1.16 * Math.sin(11 * v)) +
            0.0031 * Math.sin(29 * u + 3.4 * v) +
            0.008 * drape * Math.sin(8 * u + 14 * v)
          const fall = 0.014 * drape * Math.sin(u * 6.1 + dir + v * 11)
          return [
            dir * (x + cross * Math.cos(twist) - curl * Math.sin(twist)),
            y - cross * (0.58 - 0.29 * drape) + fall + 0.44 * curl,
            z + cross * Math.sin(twist) + curl * Math.cos(twist),
          ]
        },
        cloth,
        S.Border,
        (u, v) =>
          0.935 -
          0.102 * Math.sin(14.8 * u - 4.63 * v + 1.16 * Math.sin(11 * v)) -
          0.084 * Math.sin(17 * v),
      )
      b.silk(dir > 0 ? 7 : 8, width, rows)
    }
  }
  if (officer) {
    for (const dir of [-1, 1])
      b.grid(
        2,
        9,
        (u, v) => [
          dir * (0.127 + (u - 0.5) * 0.037 - 0.115 * v),
          1.397 - v * 0.354,
          0.071 + 0.076 * Math.sin(v * pi * 0.834),
        ],
        hide,
        S.Leather,
      )
  }
  b.mark(0)
}
export function outfit(role: Role, close: boolean, riding = false) {
  const b = new Pattern(close)
  head(b, role)
  robes(b, role)
  for (const dir of [-1, 1]) {
    sleeve(b, dir, role, riding)
    chaussure(b, dir, role)
  }
  return b.result()
}
// Fold a narrow robe around the thighs and bend the elbows towards the
// reins. This rest pose is built once and shares the ordinary faces and boots.
// Keep the height relative to the belt here for the skin and weave shader.
export function seated(role: Role, close: boolean) {
  const g = outfit(role, close, true),
    finish = g.getAttribute('finishId')
  const pos = g.getAttribute('position'),
    rig = g.getAttribute('rig')
  const S = T.MathUtils.smoothstep
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i),
      y = pos.getY(i),
      z = pos.getZ(i)
    const joint = rig.getX(i),
      side = Math.sign(x)
    if (joint === 2) {
      const k = 1 - S(y, role === 'guard' ? 0.419 : 0.269, 1.006)
      const flank = S(Math.abs(x), 0.002, 0.214)
      x *= 1 + 1.372 * k + 0.397 * Math.sin(Math.PI * k)
      z = z * (1 + 0.627 * k + 0.471 * Math.sin(Math.PI * k)) + 0.093 * k
      y = 1.009 - k * (0.067 + 0.423 * flank) + 0.018 * k * Math.sin(z * 25 + x * 9)
    } else if (joint === 5 || joint === 6) {
      const k = 1 - S(y, 0.384, 0.859)
      x += side * 0.316 * k
      z += 0.07 + 0.198 * S(y, 0.081, 0.462) * k
      y = 0.109 + y * 0.929
    } else if (joint === 3 || joint === 4) {
      const angle = 1.384 * (1 - S(y, 1.015, 1.171))
      const y1 = 1.092 + (y - 1.092) * Math.cos(angle) + (z - 0.021) * Math.sin(angle)
      const z1 = 0.021 - (y - 1.092) * Math.sin(angle) + (z - 0.021) * Math.cos(angle)
      x -= side * 0.105 * (1 - S(y, 0.801, 1.077))
      z = z1 + 0.091 * (1 - S(y, 1.028, 1.355))
      y = y1 + 0.025 * (1 - S(y, 1.081, 1.389)) - 0.043 * (1 - S(y, 0.935, 1.127))
      // Fold the four fingers around a cylindrical grip. The thumb
      // closes from above, on the other side of the leather.
      if (finish.getX(i) === 18) {
        const thumb = S(y, 1.188, 1.212)
        const length = Math.max(0, z - 0.401)
        const azimuth = Math.min(3.68, length / 0.027)
        const r = 0.028 + (Math.abs(x) - 0.119) * 0.71
        if (length > 0) {
          x = side * (0.091 + r * Math.cos(azimuth))
          z = 0.401 + r * Math.sin(azimuth)
        }
        x -= 0.013 * thumb * side
        y = 1.153 + (y - 1.153) * 0.849 - 0.025 * thumb
      }
    } else if (joint === 1) z += 0.033
    else z += 0.033 * S(y, 1, 1.44)
    pos.setXYZ(i, x, y, z)
  }
  g.computeVertexNormals()
  g.computeBoundingSphere()
  return g
}
