import { squareNail } from './ceramic'
import * as T from 'three'
import type { Pen } from '../pen'
import type { Site } from '../../types'
import { sides } from '../architecture'
import { Surface as S, Joinery, coating } from './joinery'

// Footprint and clear opening are independent of the bay count overhead.
// Widths are metric. Inferred openings are identified in the site articles.
export function portalSize(id: string): [number, number, number] {
  switch (id) {
    case 'anfu':
      return [42.5, 18.7, 6.4]
    case 'danfeng':
      return [74.5, 33, 8.5]
    case 'mingde':
      return [55.5, 18.5, 5]
    case 'chengtian':
      return [48.5, 19, 8.5]
    case 'jianfu':
      return [36, 18, 5]
    case 'wangxian':
      return [34, 18, 5]
    case 'zhuquemen':
      return [65, 20, 6.5]
    default:
      return [66, 14, 5.5]
  }
}

export type Opening = { x: number; door: number }
export function passages(id: string, n: number, width: number, door: number): Opening[] {
  // Keep the middle opening on the survey axis. East and west partition
  // thicknesses differ at Chengtian. The lost outer ends are conjectural.
  if (id === 'chengtian' && n === 3)
    return [
      { x: -4.25 - 6.8 - 3.1, door: 6.2 },
      { x: 0, door: 8.5 },
      { x: 4.25 + 6.5 + 3.2, door: 6.4 },
    ]
  const partition =
    (id === 'mingde' && n === 5) || (id === 'jianfu' && n === 3) ? 3 : (width - n * door) / (n + 1)
  return Array.from({ length: n }, (_, i) => ({
    x: (i - (n - 1) * 0.5) * (partition + door),
    door,
  }))
}

// Ramps rise from the inside of the wall and end beside the gate platform.
// They are structural fabric and stay visible with the city infill hidden.
export function ramps(p: Pen, f: Site, width: number, depth: number, height: number) {
  const length = f.id === 'danfeng' ? 54 : f.id === 'wangxian' ? 19 : f.id === 'jianfu' ? 20 : 0
  if (!length) return
  const h = height + 0.27,
    d = length === 54 ? 4 : 3.32
  const z = length === 54 ? -11.13 : -7.34
  for (const dir of sides) {
    if ((f.id === 'wangxian' && dir === 1) || (f.id === 'jianfu' && dir < 0)) continue
    const x0 = dir * width * 0.5,
      x1 = x0 + dir * length
    const center = (x0 + x1) / 2
    const n = Math.ceil(length * 1.8)
    for (let j = 0; j < n; j++) {
      const u = (j + 0.5) / n,
        y = h * (1 - u)
      const x = x0 + dir * u * length
      p.box(x, y * 0.5, z, length / n + 0.006, y, d, '#9a7853', 0, 'rammed')
    }
    // The gate platform is closed to traffic. Side stairs are scenery.
    p.block(center, z, length, d)
    const slope = Math.atan(h / length) * dir
    const span = Math.hypot(h, length)
    for (const sign of [-1, 1]) {
      const Z = z + sign * (d * 0.5 - 0.14)
      p.line([x0, h + 0.48, Z], [x1, 0.48, Z], 0.324, '#786151')
      p.line([x0, h + 0.731, Z], [x1, 0.731, Z], 0.185, '#66574a')
    }
    p.add('cube', center, h * 0.5 + 0.074, z, span, 0.165, d, '#95816a', 0, 'stone', 0, -slope)
    if (length > 30)
      for (let i = 0; i < 4; i++) {
        const x = x0 + dir * (6.6 + i * 13.1)
        p.box(x, 8.17, -0.85, 13.12, 0.51, 10.88, '#947853', 0, 'rammed')
      }
  }
}

// Gate timbers stand on individual stone bases. Recessed doors against
// the jambs leave room for walking, with transverse beams and pinned leaves.
export function gateDetail(p: Pen, f: Site, d: number, entries: Opening[]) {
  if (
    !p.textures ||
    !['anfu', 'mingde', 'danfeng', 'jianfu', 'wangxian', 'chengtian', 'zhuquemen'].includes(f.id)
  )
    return
  const b = new Joinery(),
    red = '#773627',
    edge = '#4e291e'
  for (const { x, door } of entries) {
    for (const side of [-1, 1]) {
      const X = x + side * (door / 2 - 0.188),
        facing = d * 0.5
      for (let k = 0; k <= Math.ceil(d / 1.6); k++) {
        const z = (k / Math.ceil(d / 1.6) - 0.5) * (d - 0.221)
        b.lathe(
          X,
          0.037,
          z,
          [
            [0, 0.386],
            [0.124, 0.391],
            [0.174, 0.326],
            [0.267, 0.291],
            [0.334, 0.276],
          ],
          '#8d8068',
          S.Stone,
          13,
        )
      }
      for (const sign of [-1, 1]) {
        const Z = sign * (facing + 0.171)
        b.box(X, 3.71, Z, 0.728, 7.17, 0.367, red)
        b.box(X, 7.067, Z, 0.979, 0.452, 0.621, edge)
        b.box(X, 7.375, Z, 1.164, 0.316, 0.73, red)
        b.beam([X, 5.8, Z], [X - 1.12 * side, 6.946, Z], 0.257, red)
        b.box(x, 7.37, Z, door + 0.21, 0.533, 0.411, red)
        b.box(x, 7.69, Z, door + 1.44, 0.118, 0.48, edge)
        b.box(x, 6.95, Z, door + 0.46, 0.162, 0.444, '#543127')
      }
      const leaf = Math.min(door * 0.49, d * 0.294)
      const X0 = X - side * 0.291,
        Z0 = -leaf * 0.5
      b.box(X0, 3.411, Z0, 0.147, 6.635, leaf, '#82301e', S.Plank)
      for (let j = 0; j < 7; j++) {
        const Y = 0.718 + 0.828 * j
        b.box(X0 - side * 0.091, Y, Z0, 0.073, 0.088, leaf, edge)
        for (let k = 0; k < 5; k++)
          if (f.id === 'danfeng')
            squareNail(b, X0 - side * 0.129, Y, Z0 + (leaf * (k - 2)) / 5, -side)
          else
            b.ball(
              X0 - side * 0.122,
              Y,
              Z0 + (leaf * (k - 2)) / 5,
              0.126,
              0.127,
              0.127,
              '#aa7a3c',
              S.Brass,
            )
      }
    }
    for (let k = 0; k < 8; k++)
      b.box(x + (door * (k - 3.5)) / 8, 7.13, 0, door / 8 - 0.026, 0.057, d, edge)
  }
  const geo = b.finish()
  const mat = coating(p)
  const mesh = new T.Mesh(geo, mat)
  const { x, y, z, a, s } = p.base
  mesh.rotation.y = a
  mesh.position.set(x, y, z)
  mesh.scale.setScalar(s)
  mesh.castShadow = mesh.receiveShadow = true
  p.group.add(mesh)
  p.extensions.push({
    update(camera) {
      mesh.visible = mesh.position.distanceToSquared(camera.position) < 290 ** 2
    },
    dispose() {
      geo.dispose()
      mat.dispose()
    },
  })
}
