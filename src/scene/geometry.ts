import { peakMesh } from './hill'
import { tileRows } from './tilework'
import * as T from 'three'
import { sprays } from './woods'

type XYZ = [number, number, number]
/** One roof, centered at the eave line. x,z span [-.5,.5], height spans [0,1].
 * Retain a smooth bend within each slope, with separate normals at the hip. */
export function roofShape(hip: number, nu: number, nv: number, cutoff = 1) {
  const vertices: number[] = [],
    uvs: number[] = [],
    indices: number[] = []
  const point = (k: number, u: number, v: number): XYZ => {
    const x = (u - 0.5) * (1 - hip * Math.min(v, cutoff)),
      z = 0.5 * (1 - v)
    const tip = 0.14 * Math.pow(Math.abs(u - 0.5) * 2, 4) * (1 - 0.48 * v)
    const roof = v * (0.57 + 0.43 * v) + tip
    if (k === 0) return [x, roof, z]
    if (k === 2) return [-x, roof, -z]
    const side = 0.5 * (1 - Math.min(v, cutoff) * hip)
    return k === 1 ? [side, roof, (0.5 - u) * (1 - v)] : [-side, roof, (u - 0.5) * (1 - v)]
  }
  const V = (v: XYZ, u = 0, t = 0) => {
    vertices.push(...v)
    uvs.push(u, t)
    return vertices.length / 3 - 1
  }
  const quad = (a: number, b: number, c: number, d: number) => indices.push(a, b, c, a, c, d)
  for (let k = 0; k < 4; k++) {
    const n = k % 2 ? Math.ceil(nu * 0.6) : nu
    for (let j = 0; j <= nv; j++)
      for (let i = 0; i <= n; i++) {
        const xyz = point(k, i / n, j / nv)
        const u = k % 2 ? (0.5 + xyz[2]) * 0.6 : 0.5 + xyz[0]
        const index = V(xyz, u, j / nv)
        if (i * j) quad(index - n - 2, index - n - 1, index, index - 1)
      }
    for (let i = 0; i < n; i++) {
      const a = point(k, i / n, 0),
        b = point(k, (i + 1) / n, 0)
      const c: XYZ = [b[0], b[1] - 0.066, b[2]],
        d: XYZ = [a[0], a[1] - 0.066, a[2]]
      quad(V(a), V(d), V(c), V(b))
      indices.push(V(c), V(d), V([0, -0.07, 0]))
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  g.setIndex(indices)
  g.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2))
  g.computeVertexNormals()
  return g
}
export function coneShape(sides: number, tip = 0) {
  const p: number[] = [],
    idx: number[] = [],
    uv: number[] = []
  for (let i = 0; i <= sides; i++) {
    const a = (i * 2 * Math.PI) / sides
    for (let j = 0; j <= 5; j++) {
      const r = 0.5 * (1 - ((1 - tip) * j) / 5),
        v = j / 5
      p.push(r * Math.cos(a), v * (0.6 + 0.4 * v), r * Math.sin(a))
      uv.push(i / sides, j / 5)
      const q = p.length / 3 - 1
      if (i && j) idx.push(q - 7, q - 6, q, q - 7, q, q - 1)
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}
// The vault is a continuous intrados. Independent unit width, wall depth and
// rise let the same mesh serve gate openings of different proportions.
function barrelVault() {
  const path = new T.Shape()
  path.moveTo(-0.5, -0.5)
  for (let i = 1; i <= 24; i++) {
    const phi = (Math.PI * i) / 24
    path.lineTo(-0.5 * Math.cos(phi), -0.5 + 0.5 * Math.sin(phi))
  }
  path.lineTo(0.5, 0.5)
  path.lineTo(-0.5, 0.5)
  path.closePath()
  return new T.ExtrudeGeometry(path, { depth: 1, bevelEnabled: false }).translate(0, 0, -0.5)
}
export function makeShapes() {
  return {
    cube: new T.BoxGeometry(),
    barrel: barrelVault(),
    basket: new T.CylinderGeometry(0.5, 0.356, 1, 19),
    peakHill: peakMesh(),
    largeRibs: tileRows(164),
    ribs: tileRows(87),
    smallRibs: tileRows(47),
    flag: new T.PlaneGeometry(1, 1, 12, 10),
    remote: sprays('leaves', true),
    leaves: sprays('leaves'),
    needles: sprays('needles'),
    trails: sprays('trails'),
    grass: sprays('grass'),
    octagon: new T.CylinderGeometry(0.5, 0.5, 1, 8),
    pole: new T.CylinderGeometry(0.5, 0.5, 1, 12),
    round: new T.CylinderGeometry(0.5, 0.5, 1, 32),
    trunk: new T.CylinderGeometry(0.27, 0.5, 1, 7, 1, true),
    spire: new T.ConeGeometry(0.5, 1, 10),
    ball: new T.IcosahedronGeometry(0.5, 1),
    crown: new T.DodecahedronGeometry(0.54, 0),
    leaf: new T.IcosahedronGeometry(0.55, 0),
    roof: roofShape(0.56, 14, 5),
    lowroof: roofShape(0.56, 5, 2),
    halfHip: roofShape(0.6, 14, 10, 0.4),
    gable: roofShape(0.04, 5, 2),
    peak: roofShape(0.99, 10, 4),
    cone: coneShape(8),
    octagonEave: coneShape(8, 0.507),
    rotunda: coneShape(40),
  }
}
export type Shape = keyof ReturnType<typeof makeShapes>
export const radians = Math.PI / 180
export const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(x, b))
export function randomSource(seed: number) {
  let i = seed
  return () => {
    i = (Math.imul(1664525, i) + 1013904223) >>> 0
    return i / 4294967296
  }
}
export function tint(color: string, mul: number) {
  return '#' + new T.Color(color).multiplyScalar(mul).getHexString()
}
