// Adapted from the MIT-licensed Boris Bikes tools/people/geo.mjs. See LICENSE.
// Mesh work for making people: cutting, subdividing, distance fields, cloth. A mesh is {P: positions, W: 22 weights and the point of the body it covers, per point, t: triangles of corners, c: corner -> point, uv: per corner}.
import { BASE, BONES } from './mh.mjs'
export const V = {
  sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  add: (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a, b) => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ],
  len: (a) => Math.hypot(...a),
  norm: (a) => {
    const l = Math.hypot(...a) || 1
    return a.map((x) => x / l)
  },
  mix: (a, b, t) => a.map((x, i) => x + (b[i] - x) * t),
}
export const NB = BONES.length,
  ST = NB + 3,
  clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v),
  smooth = (a, b, x) => {
    const t = clamp((x - a) / (b - a))
    return t * t * (3 - 2 * t)
  },
  lerp = (a, b, t) => a + (b - a) * t
