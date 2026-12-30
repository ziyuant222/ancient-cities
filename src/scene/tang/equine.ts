import { BufferGeometry, Float32BufferAttribute } from 'three'
import type { through } from './sections'

type Profile = ReturnType<typeof through>
type Section = ReturnType<Profile>
type Field = (x: number, y: number, z: number) => number
let coat: BufferGeometry | undefined
// The high-detail animal and its distant silhouette share one set of
// anatomical sections. Use a signed union around the scapula and haunch,
// so the muscle can flex into the barrel without a seam between surfaces.
function row(p: Profile, h: number): Section {
  const increasing = p(0)[0] < p(1)[0]
  let a = 0,
    b = 1
  for (let i = 0; i < 16; i++) {
    const m = (a + b) / 2
    if (p(m)[0] < h === increasing) a = m
    else b = m
  }
  const [at, q, w, d] = p((a + b) / 2)
  return [Math.abs(h - at), q, w, d]
}
function ellipse(x: number, z: number, w: number, d: number) {
  const i = x / w,
    j = z / d
  return (Math.sqrt(i * i + j * j) - 1) * Math.min(w, d)
}
function blend(a: number, b: number, k: number) {
  const l = Math.max(0, k - Math.abs(a - b))
  return Math.min(a, b) - (l * l * 0.25) / k
}
function field(
  step: number,
  back: Profile,
  neck: Profile,
  head: Profile,
  fore: Profile,
  hind: Profile,
): Field {
  // Index by height once, so the surface sampler below never solves
  // the spline inversion at every voxel.
  const levels = Array.from({ length: Math.ceil(2.19 / step) }, (_, j) => {
    const y = j * step
    return [neck, head, fore, hind].map((p) => row(p, y))
  })
  const ribs = Array.from({ length: Math.ceil(2.48 / step) }, (_, j) => row(back, j * step - 1))
  const radius = (x: number, z: number, s: Section) =>
    Math.max(s[0] > 0.0003 ? s[0] : -1, ellipse(x, z - s[1], s[2], s[3]))
  const bulge = (x: number) => Math.exp(-x * x)
  return (X, Y, Z) => {
    const x = Math.abs(X * step - 0.47),
      y = Y * step,
      z = Z * step - 1
    const [n, h, f, t] = levels[Y]
    let d = 1
    if (y > 0.694 && y < 1.68 && z > -0.943 && z < 0.769) {
      const [end, w, top, bottom] = ribs[Z]
      const t = (y - bottom) / (top - bottom)
      const shoulder =
        0.053 * bulge((z - 0.425 - 0.327 * (t - 0.42)) / 0.12) * bulge((t - 0.48) / 0.36)
      const rump = 0.025 * bulge((z + 0.55) / 0.19) * bulge((t - 0.38) / 0.4)
      const flank = 0.011 * bulge((z + 0.274) / 0.089) * bulge((t - 0.412) / 0.21)
      d = Math.max(
        end > 0.0003 ? end : -1,
        ellipse(
          x,
          y - (top + bottom) * 0.5,
          Math.max(0.008, w + shoulder + rump - flank),
          Math.max(0.008, (top - bottom) * 0.5),
        ),
      )
    }
    if (y < 1.46) {
      if (z > 0.102 && z < 0.747) d = blend(d, radius(x - 0.163, z, f), 0.062)
      if (z < -0.212 && z > -0.981) d = blend(d, radius(x - 0.181, z, t), 0.077)
    }
    if (y > 1.108 && z > 0.179) {
      const taper = 0.052 * bulge((y - 1.373) / 0.179)
      d = blend(d, radius(x, z, n), 0.032 + taper)
      if (y > 1.44 && z > 0.702) {
        const cheek = 0.012 * bulge((y - 1.789) / 0.05)
        d = blend(
          d,
          Math.max(h[0] > 0.0003 ? h[0] : -1, ellipse(x, z - h[1], h[2] + cheek, h[3])),
          0.022,
        )
      }
    }
    return d
  }
}

// Surface nets. Place one vertex inside each straddling cell at the
// mean of its twelve edge intersections. Each crossed lattice edge
// joins a cyclic group of four vertices, sharing normals throughout.
function skin(sample: Field, step: number) {
  const nx = Math.ceil(0.938 / step),
    ny = Math.ceil(2.129 / step),
    nz = Math.ceil(2.433 / step)
  const n = nx * ny * nz,
    plane = nx * ny
  const values = new Float32Array(n),
    indices = new Int32Array(n)
  const vertices: number[] = [],
    triangles: number[] = []
  const stride = [1, nx, plane]
  const offsets = [0, 1, nx, 1 + nx, plane, plane + 1, plane + nx, plane + nx + 1]
  const segments: number[][] = []
  for (let i = 0; i < 8; i++) for (let a = 0; a < 3; a++) if (!(i & (1 << a))) segments.push([i, a])
  for (let k = 0, i = 0; k < nz; k++)
    for (let j = 0; j < ny; j++) for (let l = 0; l < nx; l++, i++) values[i] = sample(l, j, k)
  for (let k = 0; k < nz - 1; k++)
    for (let j = 0; j < ny - 1; j++)
      for (let l = 0; l < nx - 1; l++) {
        const i = l + j * nx + k * plane
        const neg = values[i] < 0
        let same = true
        for (let v = 1; v < 8; v++)
          if (values[i + offsets[v]] < 0 !== neg) {
            same = false
            break
          }
        if (same) continue
        let x = 0,
          y = 0,
          z = 0,
          count = 0
        for (const [v, axis] of segments) {
          const a = values[i + offsets[v]],
            b = values[i + offsets[v] + stride[axis]]
          if (a < 0 === b < 0) continue
          const t = a / (a - b)
          x += (v & 1) + (axis === 0 ? t : 0)
          y += ((v >> 1) & 1) + (axis === 1 ? t : 0)
          z += ((v >> 2) & 1) + (axis === 2 ? t : 0)
          count++
        }
        const base = (indices[i] = vertices.length / 3)
        vertices.push(
          (l + x / count) * step - 0.47,
          (j + y / count) * step,
          (k + z / count) * step - 1,
        )
        for (let a = 0; a < 3; a++) {
          if (neg === values[i + stride[a]] < 0) continue
          const b = stride[(a + 1) % 3],
            c = stride[(a + 2) % 3]
          const p = indices[i - b],
            q = indices[i - b - c],
            r = indices[i - c]
          if (neg) triangles.push(base, p, q, base, q, r)
          else triangles.push(base, r, q, base, q, p)
        }
      }
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(vertices, 3))
  g.setIndex(triangles)
  return g
}
export function equine(back: Profile, neck: Profile, head: Profile, front: Profile, hind: Profile) {
  const step = 0.0165
  // This never reaches the GPU directly. Joinery copies its vertices into
  // the single articulated mount. Revisiting the city reuses the CPU data.
  return (coat ??= skin(field(step, back, neck, head, front, hind), step))
}
