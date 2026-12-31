import * as T from 'three'
import type { Pen } from '../pen'
import { randomSource } from '../geometry'
import { canopyMaterial } from './canopyMaterial'

const prepared = new WeakSet<Pen>()

// Retain the existing landmark pine placement and batching path. Its crown is
// built from small pitched needle sprays around successive branch whorls;
// none of these geometry/material objects are shared with another city's Pen.
export function prepareConifer(p: Pen) {
  if (p.city.id !== 'changan' || prepared.has(p)) return
  prepared.add(p)
  const xyz: number[] = [],
    normals: number[] = [],
    colors: number[] = [],
    uv: number[] = [],
    indices: number[] = [],
    rng = randomSource(916732)
  for (let tier = 0; tier < 7; tier++)
    for (let limb = 0; limb < 5; limb++)
      for (const side of [-1, 1]) {
        const t = tier / 6,
          angle = limb * Math.PI * 0.4 + tier * 1.37 + side * 0.38 + rng() * 0.2,
          sn = Math.sin(angle),
          cs = Math.cos(angle),
          radius = 0.39 * (1 - t * 0.79),
          width = (0.28 + rng() * 0.065) * (1 - t * 0.67),
          base = -0.42 + tier * 0.117 + (rng() - 0.5) * 0.025,
          start = xyz.length / 3
        for (let row = 0; row <= 2; row++)
          for (let col = 0; col <= 2; col++) {
            const u = col / 2,
              v = row / 2,
              spread = (u - 0.5) * width,
              reach = 0.025 + radius * v + Math.sin(u * Math.PI) * 0.035,
              rise = 0.105 * v + Math.sin(v * Math.PI) * 0.075
            const x = sn * reach + cs * spread,
              y = base + rise + side * spread * 0.17,
              z = cs * reach - sn * spread
            xyz.push(x, y, z)
            uv.push(u, v)
            const n = new T.Vector3(
              sn * 0.7 + cs * spread,
              0.56 + v * 0.23,
              cs * 0.7 - sn * spread,
            ).normalize()
            normals.push(n.x, n.y, n.z)
            const light = 0.74 + v * 0.21 + rng() * 0.08
            colors.push(light * 0.92, light, light * 0.94)
            if (row && col) {
              const k = start + row * 3 + col
              indices.push(k - 4, k - 3, k, k - 4, k, k - 1)
            }
          }
      }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
  geometry.setAttribute('normal', new T.Float32BufferAttribute(normals, 3))
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geometry.setIndex(indices)
  geometry.computeBoundingSphere()
  p.shapes.needles.dispose()
  p.shapes.needles = geometry
  p.materials.needles.dispose()
  p.materials.needles = canopyMaterial('needles', p.uniforms)
}
