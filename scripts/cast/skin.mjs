// Fit the visible part of the *posed* MakeHuman mesh. The seam runs under the
// cloth. Neck, jaw, ears, fingers and eyelashes never come from a second body.
import { BASE, WEIGHTS, MH } from './boris/mh.mjs'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  V,
  curve,
  clamp,
  smooth,
  lerp,
  bell,
  abs,
  cos,
  sin,
  tau,
  hypot,
  max,
  min,
} from './weave.mjs'

// The two lip edges can share an elevation. Use the CC0 facial weights
// instead of guessing the jaw from the height of each point on the face.
const facial = JSON.parse(readFileSync(join(MH, 'rigs/standard/weights.default.json'))).weights
const jaw = new Float32Array(BASE.n)
for (const [bone, mm] of Object.entries({
  jaw: 4.97,
  oris01: 7.14,
  'oris07.L': 5.05,
  'oris07.R': 5.05,
  'levator05.L': 1.94,
  'levator05.R': 1.94,
  oris05: -0.32,
}))
  for (const [index, weight] of facial[bone]) jaw[index] += (weight * mm) / 1000
function influence(a, i) {
  const w = {}
  for (let j = 0; j < 22; j++) {
    const t = WEIGHTS.w[22 * i + j]
    if (t > 0.0001) w[j] = t
  }
  const fingers = a.fingers.get(i)
  if (fingers) {
    const side = a.point(i)[0] < 0 ? 0 : 1,
      hand = 9 + 4 * side
    const f = clamp(fingers[0]),
      p = min(1 - f, fingers[1]),
      handWeight = w[hand] || 0
    w[24 + 2 * side] = f * handWeight
    w[25 + 2 * side] = p * handWeight
    w[hand] = (1 - f - p) * handWeight
  }
  return w
}
function expression(a, [x, y, z], lash = 0) {
  const [ex, ey, ez] = a.eyes[1],
    dx = abs(x) - ex
  const [_, my, mz] = a.lip
  // Lids travel on a shallow arc around the cornea. The lower lid also rises.
  const h = y - ey - 0.12 * dx
  const near = smooth(0.018, 0.009, abs(dx)) * smooth(-0.0005, -0.012, z - ez)
  const close =
    lash === 1
      ? 0.0012
      : lash === 2
        ? -0.0066
        : near * (h > 0 ? -0.0065 * smooth(0.016, 0.003, h) : 0.00145 * smooth(-0.011, -0.004, h))
  const drop =
    smooth(0.041, 0.013, abs(x)) * smooth(0.038, 0.006, z - mz) * smooth(0.003, -0.001, y - my)
  const lower =
    smooth(0.075, 0.026, abs(x)) *
    smooth(0.078, 0.036, z - mz) *
    smooth(-0.007, -0.019, y - my) *
    smooth(-0.091, -0.043, y - my)
  return [close, -0.0057 * drop - 0.0031 * lower, 0.26 * close, 0.0008 * drop + 0.0014 * lower]
}
function complexion(a, p, uv, id) {
  const [x, y, z] = p,
    [ex, ey, ez] = a.eyes[1]
  const near = smooth(-0.001, -0.015, z - ez)
  const lip =
    bell((y - a.lip[1]) / 0.009) *
    bell((x / 0.021) ** 2) *
    smooth(a.lip[2] + 0.011, a.lip[2] - 0.0005, z)
  const brow = bell((abs(x) - ex) / 0.018) * bell((y - ey - 0.0004) / 0.011) * near
  const shade = 1 - 0.18 * brow - 0.112 * bell((y - a.neck - 0.036) / 0.04)
  const cheek = bell((abs(x) - 0.041) / 0.021) * bell((y - ey + 0.026) / 0.017) * near
  const chin =
    bell((y - a.lip[1] + 0.027) / 0.024) * smooth(0.083, 0.039, abs(x)) * smooth(-0.08, -0.13, z)
  const move = expression(a, p)
  move[1] = -jaw[id]
  move[3] = jaw[id] * 0.238
  return {
    ao: shade,
    detail: clamp(cheek * (a.woman ? 0.8 : 0.38) + lip * 0.85),
    dye: uv ? smooth(a.neck + 0.018, a.neck + 0.074, y) : 0,
    move,
    chin,
  }
}
// Closest surface along a ray. Brow hairs use this head's brow ridge. Stubble
// uses the triangles of the cheek directly, never a plane in front of it.
function front(patch) {
  const area = []
  for (let i = 0; i < patch.indices.length; i += 3) {
    const [a, b, c] = patch.indices.slice(i, i + 3).map((i) => patch.vertices[i].p)
    if (max(a[2], b[2], c[2]) > -0.06) continue
    const dx = b[0] - a[0],
      dy = b[1] - a[1],
      sx = c[0] - a[0],
      sy = c[1] - a[1],
      det = dx * sy - sx * dy
    if (abs(det) > 1e-13)
      area.push({
        a,
        b,
        c,
        dx,
        dy,
        sx,
        sy,
        inv: 1 / det,
        x0: min(a[0], b[0], c[0]),
        x1: max(a[0], b[0], c[0]),
      })
  }
  return (x, y) => {
    let z = 0
    for (const { a, b, c, dx, dy, sx, sy, inv, x0, x1 } of area) {
      if (x < x0 || x > x1) continue
      const s = ((x - a[0]) * sy - (y - a[1]) * sx) * inv
      if (s < 0 || s > 1) continue
      const t = ((y - a[1]) * dx - (x - a[0]) * dy) * inv
      if (t >= 0 && s + t <= 1) z = min(z, a[2] + s * (b[2] - a[2]) + t * (c[2] - a[2]))
    }
    if (!z) throw Error('No brow surface at ' + x + ' ' + y)
    return z
  }
}
export function skin(g, era) {
  const a = g.actor,
    { woman, eyes, J, point } = a
  const face = g.panel('profile', 'face', 5, 1.04),
    hands = g.panel('hands', 'skin', 9, 0.97)
  const seams = new Map()
  for (const f of BASE.groups.body) {
    const ps = f.map(([id]) => point(id))
    const head = ps.some(
      ([x, y, z]) =>
        y > a.neck + 0.003 || (y > a.neck - 0.111 && abs(x) < (z < -0.051 ? 0.062 : 0.048)),
    )
    const hand =
      !head &&
      ps.some(
        ([x, y], i) =>
          y < J[9][1] + 0.076 &&
          abs(x) > 0.132 &&
          WEIGHTS.w[22 * f[i][0] + (x < 0 ? 9 : 13)] > 0.003,
      )
    if (!head && !hand) continue
    if (head && ps.every(([x, y, z]) => y < a.neck - 0.045 && z > 0)) continue
    if (head && ps.some(([x, y, z]) => abs(x) > 0.083 && y < a.neck - 0.012)) continue
    const patch = head ? face : hands
    const ix = f.map(([id, tex], j) => {
      if (seams.has(tex)) return seams.get(tex)
      const p = ps[j],
        w = influence(a, id)
      if (!Object.keys(w).length) w[head ? 5 : p[0] < 0 ? 9 : 13] = 1
      const u = (BASE.vt[2 * tex] * 2048 - 1304) / 736,
        v = (BASE.vt[2 * tex + 1] * 2048 - 296) / 1384
      const info = head ? complexion(a, p, u >= 0 && u <= 1 && v >= 0 && v <= 1, id) : { ao: 0.95 }
      const k = patch.add(p, clamp(u), clamp(v), { ...info, w })
      seams.set(tex, k)
      return k
    })
    patch.tri(ix[0], ix[1], ix[2])
    patch.tri(ix[0], ix[2], ix[3])
  }
  const surface = front(face)
  for (const [i, c] of eyes.entries()) {
    const side = i ? 1 : -1
    // Cornea; UV measured on the eye, not on the head. Shader shades limbus,
    // iris fibres, pupil and the small reflection of the sky separately.
    const r = 0.01475
    g.ring(
      'eye',
      'eye',
      28 + i,
      32,
      20,
      (angle, v) => {
        const q = (v - 0.5) * (Math.PI - 0.0005)
        const n = [sin(angle) * cos(q), sin(q), -cos(angle) * cos(q)]
        const p = V.add(c, n, r)
        return { p, normal: n, uv: [0.5 + n[0] * 0.5, 0.5 + n[1] * 0.5], ao: 0.99 }
      },
      { rate: 0.87 },
    )
    // Helper quads give the root line only; a solid helper surface reads
    // as eyeliner. Separate short, tapered fibres let light pass through.
    const roots = [14891, 14887, 14886, 14885, 14868, 14867, 14869, 14870, 14871, 14873, 14911].map(
      (k) => point(k - (i ? 0 : 125)),
    )
    for (let n = 0; n < 29; n++) {
      const u = (n + 0.5) / 29,
        p = curve(roots, u)
      const length =
        (0.0015 + 0.0037 * sin(Math.PI * u * 0.79)) * (woman ? 1 : 0.71) * (0.9 + 0.1 * sin(n * 38))
      const delta = expression(a, p, 2)
      g.thread(
        'lash',
        'lash',
        5,
        (t) => [
          p[0] + side * t * (0.00031 + 0.0011 * u),
          p[1] + length * (t * t * 0.51 - 0.15 * t),
          p[2] - length * t - 0.00034,
        ],
        (t) => 0.000238 * (1 - 0.95 * t),
        4,
        3,
        { rate: 0.43, move: () => delta, detail: 0.83 },
      )
    }
    // Fine guard hairs grow over the softer brow painted on the surface.
    const h = (a.age - 30) / 68
    for (let n = 0; n < 34; n++) {
      const start = 0.026 + (0.859 * n) / 34 + 0.0073 * cos(n * 7)
      g.thread(
        'brow hairs',
        'brow',
        5,
        (t) => {
          const u = start + t * (0.038 + 0.065 * start + 0.015 * sin(14 * n))
          const x = side * (c[0] - 0.019 + u * (woman ? 0.04 : 0.043))
          const rise = (woman ? 0.0049 - h * 0.005 : 0.0039) * sin(Math.PI * u * 0.848)
          const y =
            c[1] +
            (woman ? 0.0127 : 0.0119) +
            rise -
            0.005 * u * u +
            (t - 0.455 + 0.36 * sin(n * 12.9)) * (woman ? 0.0021 : 0.00287)
          return [x, y, surface(x, y) - 0.000285]
        },
        (t) => 0.000111 * (1 - 0.92 * t),
        4,
        3,
        { rate: 0.19, detail: 0.63 + sin(n * 8) * 0.187 },
      )
    }
  }
  // Dark oral cavity just behind the lips. Lower edge descends with the jaw.
  g.sheet(
    'lips',
    'mouth',
    5,
    24,
    5,
    (u, t) => {
      const dx = u - 0.5,
        x = dx * 0.042
      const z = a.lip[2] + 0.00247 + 0.034 * dx * dx
      const y = a.lip[1] + 0.0013 - 0.012 * t
      return { p: [x, y, z], move: [0, -0.003 * t, 0, 0] }
    },
    { rate: 0.38 },
  )
  if (era === 'tang' && a.id === 'shawl') {
    const y = eyes[0][1] + 0.025
    for (let n = 0; n < 3; n++) {
      const x = (n - 1) * 0.0023,
        h = y - (n === 1 ? 0 : 0.0026)
      g.oval(
        'huadian',
        'rouge',
        5,
        [x, h, surface(x, h) - 0.00012],
        [0.00144, n === 1 ? 0.0029 : 0.0015, 0.00033],
        8,
        6,
      )
    }
  }
  // Beard and moustache grow out of the actual jaw. Roots and ends inherit its motion.
  if (['trader', 'elder', 'official', 'boatman'].includes(a.id)) {
    const long = a.id === 'elder',
      chin = a.id !== 'official',
      [_, y, z] = a.lip
    // A thin, continuous undercoat follows the upper lip and jaw. The
    // outer strands break its edge without leaving a row of holes in motion.
    if (chin)
      g.sheet(
        'undercoat',
        'chin',
        5,
        31,
        14,
        (u, t) => {
          const q = 2 * u - 1,
            w = 0.0217 * (1 - 0.39 * t * t)
          const x = w * q + 0.0011 * sin(36 * u) * t
          const h = y - 0.014 - 0.004 * sin(u * 3.14)
          const drop = (long ? 0.048 : 0.022) * (1 - 0.6 * q * q) * t
          const p = [x, h, surface(x, h) - 0.00041]
          const move = expression(a, p)
          p[1] -= drop
          p[2] -= 0.006 * t + 0.0017 * sin(u * 19 + t) * t
          return {
            p,
            ao: 0.86 + 0.19 * cos(74 * u),
            move,
            detail: long ? 0.46 + 0.21 * cos(49 * u) : 0.08,
          }
        },
        { rate: 0.76 },
      )
    for (const side of [-1, 1])
      g.sheet(
        'upper lip',
        'chin',
        5,
        21,
        6,
        (u, t) => {
          const x = side * (0.0012 + u * 0.0176 + 0.0016 * t)
          const h =
            y +
            0.01146 -
            0.005 * u * u -
            0.00334 * t +
            0.0011 * sin(Math.PI * u) +
            0.00065 * sin(71 * u)
          const p = [x, h, surface(x, h) - 0.00062 - 0.00071 * t]
          return {
            p,
            ao: 0.95 + 0.13 * sin(u * 44),
            move: expression(a, p),
            detail: long ? 0.51 + 0.23 * sin(28 * u) : 0.14,
          }
        },
        { rate: 0.88, flip: side < 0 },
      )
    const bunches = (n, root, beard = false) => {
      for (let k = 0; k < n; k++) {
        const u = (k + 0.5) / n,
          [x, h, len, dr, dx] = root(u, k)
        const anchor = [x, h, surface(x, h) - 0.00068 - 0.00048 * cos(k * 8)],
          move = expression(a, anchor)
        const end = V.add(anchor, [dx, -len, -dr - (len > 0.015 ? 0.008 : 0.003)])
        const curve = (t) => [
          lerp(x, end[0], t) + sin(k * 37) * 0.0006 * t * t,
          lerp(h, end[1], t),
          lerp(anchor[2], end[2], t) + 0.003 * t * t,
        ]
        g.thread(
          'whiskers',
          'chin',
          5,
          curve,
          (t) => (beard ? 0.00046 : 0.000307) * (1 + 0.43 * cos(k * 53)) * (1 - t ** 1.56 * 0.94),
          beard ? 7 : 5,
          4,
          {
            rate: 0.467,
            ao: () => 0.84 + 0.29 * sin(k * 44),
            move: () => move,
            detail: long ? 0.63 + 0.363 * cos(k * 57) : 0.17,
          },
        )
      }
    }
    if (chin)
      bunches(
        178,
        (u, k) => [
          (u - 0.5) * 0.043,
          y - 0.012 - 0.004 * sin(u * 3.14) + 0.00288 * sin(k * 14.1),
          (0.019 + (long ? 0.038 : 0.007) * sin(u * 3.14)) * (0.963 + 0.17 * sin(7.91 * k)),
          0.0025 + 0.0033 * sin(u * 3.14),
          (0.5 - u) * 0.009 + 0.0013 * sin(k * 5.22),
        ],
        true,
      )
    for (const side of [-1, 1])
      bunches(102, (u, k) => [
        side * (0.001 + u * 0.0185),
        y + 0.012 - 0.0039 * u ** 2 + 0.00173 * sin(k * 26.2 + side) + 0.0008 * cos(k * 14.6),
        (0.0048 + 0.009 * u ** 2) * (0.964 + 0.215 * cos(k * 2.5)),
        0.00137 - 0.00233 * u + 0.000527 * sin(k * 13),
        side * (0.00223 + 0.005 * u + 0.00076 * cos(k * 6.85)),
      ])
  }
}
