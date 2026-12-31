import { V, clamp, smooth, lerp } from './boris/geo.mjs'
export { V, clamp, smooth, lerp }
export const tau = 2 * Math.PI,
  { sin, cos, abs, exp, hypot, pow, max, min, sqrt } = Math
export const bell = (x) => exp(-x * x)
export const mixBones = (a, b, t) => ({ [a]: 1 - t, [b]: t })
export const material = {
  face: 0,
  skin: 1,
  hair: 2,
  coat: 3,
  skirt: 4,
  trim: 5,
  collar: 6,
  ivory: 7,
  shoe: 8,
  ink: 9,
  metal: 10,
  pearl: 11,
  eye: 12,
  mouth: 13,
  hat: 14,
  brocade: 15,
  leather: 16,
  piping: 17,
  straw: 18,
  lip: 19,
  rouge: 20,
  veil: 21,
  brow: 22,
  chin: 23,
  tassel: 24,
  sash: 25,
  metalDark: 26,
  lash: 27,
  lining: 28,
  lapel: 29,
  hemp: 30,
}
// Interpolate through all cross sections; clamp the ends to keep the hems in place.
export function loft(profile, t) {
  const j = profile.findIndex((q) => q[0] >= t)
  if (j <= 0) return profile[j === 0 ? 0 : profile.length - 1].slice(1)
  const a = profile[j - 1],
    b = profile[j],
    c = profile[Math.max(0, j - 2)],
    d = profile[Math.min(profile.length - 1, j + 1)]
  const u = (t - a[0]) / (b[0] - a[0]),
    dt = (b[0] - a[0]) * u * (1 - u)
  return a
    .slice(1)
    .map(
      (v, i) =>
        lerp(v, b[i + 1], smooth(0, 1, u)) +
        dt *
          (((1 - u) * (b[i + 1] - c[i + 1])) / (b[0] - c[0]) -
            (u * (d[i + 1] - v)) / (d[0] - a[0])),
    )
}
export const curve = (pts, u) =>
  loft(
    pts.map((q, i) => [i / (pts.length - 1), ...q]),
    u,
  )
export function polar(x, z) {
  return Math.atan2(x, -z)
}

export class Cloth {
  constructor(actor) {
    this.actor = actor
    this.parts = []
  }
  panel(name, kind, weights, rate = 1) {
    if (material[kind] === undefined) throw Error(kind)
    const vertices = [],
      indices = []
    const add = (p, u = 0, v = 0, options = {}) => {
      const {
        ao = 1,
        dye = 0,
        detail = 0,
        move = [0, 0, 0, 0],
        w = typeof weights === 'function' ? weights(p, u, v) : weights,
        normal = null,
      } = options
      const id = vertices.length
      vertices.push({
        p,
        uv: [u, v],
        ao,
        dye,
        detail,
        move,
        w: typeof w === 'number' ? { [w]: 1 } : w,
        normal,
        kind: material[kind],
      })
      return id
    }
    const tri = (a, b, c, flip = false) => indices.push(a, flip ? c : b, flip ? b : c)
    const piece = { vertices, indices, kind, name, rate, add, tri }
    this.parts.push(piece)
    return piece
  }
  // Shared ring seams let the normals, skin weights and decimation agree.
  sheet(name, kind, weights, n, m, point, { wrap = false, flip = false, rate = 1 } = {}) {
    const piece = this.panel(name, kind, weights, rate)
    const cols = wrap ? n : n + 1
    for (let j = 0; j <= m; j++)
      for (let i = 0; i < cols; i++) {
        const u = i / n,
          v = j / m,
          data = point(u, v)
        const { p, uv = [u, v] } = Array.isArray(data) ? { p: data } : data
        piece.add(p, ...uv, data)
        if (j && i < n) {
          const a = (j - 1) * cols + i,
            b = (j - 1) * cols + ((i + 1) % cols)
          piece.tri(a, b, b + cols, flip)
          piece.tri(a, b + cols, a + cols, flip)
        }
      }
    return piece
  }
  // Rings run from the front along +x. For bottom-to-top surfaces flip the cross product.
  ring(name, kind, w, n, m, point, opts) {
    return this.sheet(name, kind, w, n, m, (u, t) => point(u * tau, t), {
      wrap: true,
      flip: true,
      ...opts,
    })
  }
  thread(name, kind, w, path, r, n = 16, k = 6, opts = {}) {
    const at = typeof path === 'function' ? path : (t) => curve(path, t)
    let u = null,
      forward
    return this.sheet(
      name,
      kind,
      w,
      k,
      n,
      (s, t) => {
        const c = at(t)
        if (s === 0) {
          forward = V.norm(V.sub(at(Math.min(1, t + 0.0003)), at(Math.max(0, t - 0.0003))))
          if (!u) u = Math.abs(forward[1]) < 0.96 ? [0, 1, 0] : [0, 0, 1]
          u = V.norm(V.add(u, forward, -V.dot(u, forward)))
        }
        const v = V.cross(forward, u)
        const radius = typeof r === 'number' ? r : r(t)
        const normal = V.add(
          u.map((x) => x * cos(s * tau)),
          v,
          sin(s * tau),
        )
        return {
          p: V.add(c, normal, radius),
          ao: opts.ao?.(s, t) ?? 1,
          normal,
          move: opts.move?.(s, t),
          dye: opts.dye ?? 0,
          detail: opts.detail ?? 0,
        }
      },
      { wrap: true, rate: 0.35, ...opts },
    )
  }
  oval(name, kind, w, [x, y, z], [rx, ry, rz], n = 16, m = 9, opts = {}) {
    return this.ring(
      name,
      kind,
      w,
      n,
      m,
      (a, t) => {
        const l = (t - 0.5) * (Math.PI - 0.0005),
          b = cos(l)
        const normal = V.norm([(sin(a) * b) / rx, sin(l) / ry, (-cos(a) * b) / rz])
        return { p: [x + rx * sin(a) * b, y + ry * sin(l), z - rz * cos(a) * b], normal, ...opts }
      },
      { rate: 0.55 },
    )
  }
}
