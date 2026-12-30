import * as T from 'three'
import { randomSource } from '../geometry'
import { Joinery, Surface as S, type XYZ } from './joinery'

// Upright and oblique limbs fork well below the canopy. The end of each
// limb is also the origin of its rosette of leafy sprays.
export function scholarTree() {
  const rng = randomSource(571238)
  const b = new Joinery()
  const xyz: number[] = [],
    normals: number[] = [],
    uv: number[] = [],
    indices: number[] = []
  const tau = Math.PI * 2
  const bark = '#564134',
    tip = '#64503a'
  const branch = (a: XYZ, q: XYZ, w: number, W: number) => {
    const A = new T.Vector3(...a),
      D = new T.Vector3(...q).sub(A)
    const u = new T.Vector3(0, 0, 1).cross(D).normalize()
    const v = new T.Vector3().crossVectors(u, D).normalize()
    const pos = new T.Vector3(),
      angle = rng() * tau
    b.grid(
      w > 0.083 ? 11 : 6,
      w > 0.083 ? 4 : 2,
      (t, k) => {
        const alpha = t * tau,
          r = (w * (1 - k) + k * W) * (1 + 0.118 * Math.sin(3 * alpha + angle))
        const sag = w * Math.sin(k * Math.PI)
        pos.copy(A).addScaledVector(D, k)
        pos.addScaledVector(u, r * Math.cos(alpha) + sag * 0.48)
        pos.addScaledVector(v, r * Math.sin(alpha) - sag * 0.31)
        return [pos.x, pos.y, pos.z]
      },
      w > 0.071 ? bark : tip,
      S.Wood,
    )
  }
  const crown = (x: number, y: number, z: number, theta: number, count: number) => {
    for (let j = 0; j < count; j++) {
      const angle = theta + (rng() - 0.5) * 4.12
      const s = Math.sin(angle),
        c = Math.cos(angle)
      const rise = 0.34 + rng() * 1.88
      const span = 1.42 + rng() * 1.216
      const out = (1.92 + rng() * 0.477) * Math.sqrt(Math.max(0.07, 1 - (rise / 2.44) ** 2))
      const tilt = (rng() - 0.5) * 1.78
      const curl = 0.19 + rng() * 0.44
      const drift = (rng() - 0.5) * 0.94
      const start = xyz.length / 3
      for (let v = 0; v < 3; v++)
        for (let u = 0; u < 3; u++) {
          const t = v * 0.5,
            k = u * 0.5 - 0.5
          const l = out * t + curl * (0.28 - k * k)
          const d = span * k + drift * t
          const X = (x + s * l + c * d) / 8.65,
            Y = (y + rise * t + tilt * k + curl * Math.sin(t * Math.PI) - 7.26) / 6.29,
            Z = (z + c * l - s * d) / 8.65
          xyz.push(X, Y, Z)
          uv.push(u * 0.5, t)
          const n = new T.Vector3(X + 0.108 * s, Y + 0.13 + 0.084 * rise, Z + 0.108 * c).normalize()
          normals.push(n.x, n.y, n.z)
          if (v * u) {
            const k = start + v * 3 + u
            indices.push(k - 4, k - 3, k, k - 4, k, k - 1)
          }
        }
    }
  }
  branch([0, -0.59, 0], [0.092, 1.03, -0.071], 0.339, 0.212)
  branch([0.092, 0.991, -0.071], [-0.098, 3.04, 0.079], 0.227, 0.195)
  branch([-0.098, 2.88, 0.079], [0.121, 5.37, 0.201], 0.191, 0.131)
  branch([0.121, 5.32, 0.201], [0.19, 7.57, 0.047], 0.134, 0.044)
  for (let i = 0; i < 9; i++) {
    const angle = i * 2.398
    const dx = Math.sin(angle),
      dz = Math.cos(angle)
    branch([dx * 0.112, 0.74, dz * 0.112], [dx * 0.932, -0.186, dz * 0.932], 0.139, 0.071)
  }
  for (let i = 0; i < 14; i++) {
    const a = i * 2.398 + rng() * 0.41,
      c = Math.cos(a),
      s = Math.sin(a)
    const y = 2.81 + 0.334 * i
    const radius = (1.74 + rng() * 0.864) * (1 - 0.53 * (i / 14) ** 3)
    const mid: XYZ = [s * radius * 0.561, y + 1.04, c * radius * 0.561]
    const end: XYZ = [s * radius, y + 1.67 + rng() * 0.69, c * radius]
    const pivot: XYZ = y < 4.48 ? [-0.07, y, 0.1] : [0.135, y, 0.166]
    branch(pivot, mid, 0.107 - i * 0.0039, 0.067)
    branch(mid, end, 0.068, 0.017)
    crown(...end, a, 7)
    for (const sign of [-1, 1]) {
      const side: XYZ = [
        mid[0] + s * 0.62 + c * 0.963 * sign,
        mid[1] + 1.256 + rng() * 0.82,
        mid[2] + c * 0.62 - s * 0.963 * sign,
      ]
      branch(mid, side, 0.042, 0.013)
      crown(...side, a + sign, 5)
    }
  }
  const leaves = new T.BufferGeometry()
  leaves.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
  leaves.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  leaves.setAttribute('normal', new T.Float32BufferAttribute(normals, 3))
  leaves.setIndex(indices)
  return { leaves, branches: b.finish() }
}
