import * as T from 'three'
import type { Ground } from './plan'
import type { Pen } from './pen'
import { clamp, randomSource } from './geometry'

// A single-channel map of incidental foot traffic. Fade the ground next to homes,
// shops and approach roads into beaten earth. Do not extend the measured roadways
// or change the collision map. Each pixel covers a two-unit square.
export function wearMap(g: Ground) {
  const n = 512
  const pixels = new Uint8Array(n * n)
  function plot(
    x0: number,
    z0: number,
    x1: number,
    z1: number,
    weight: number,
    falloff: (x: number, z: number) => number,
  ) {
    const start = (x: number) => Math.max(0, Math.floor((x + n) / 2))
    const end = (x: number) => Math.min(n, Math.ceil((x + n) / 2))
    const a = end(x1),
      b = end(z1)
    for (let j = start(z0); j < b; j++) {
      for (let i = start(x0); i < a; i++) {
        const s = clamp(falloff(i * 2 + 1 - n, j * 2 + 1 - n), 0, 1)
        const k = j * n + i
        pixels[k] = Math.max(pixels[k], Math.round(weight * s * s * (3 - 2 * s)))
      }
    }
  }
  for (const {
    kind,
    rect: [x, z, w, d],
  } of g.plan.zones) {
    if (!['ward', 'house', 'bazaar', 'court', 'plaza'].includes(kind)) continue
    const value = kind === 'ward' ? 137 : kind === 'house' ? 163 : 208
    const pad = kind === 'bazaar' ? 10 : 7
    plot(x - pad, z - pad, x + w + pad, z + d + pad, value, (u, v) => {
      const edge = Math.max(x - u, u - x - w, z - v, v - z - d)
      return 1 - Math.max(0, edge + 1) / (pad + 1)
    })
  }
  for (const {
    kind,
    a: [x, z],
    b: [x1, z1],
    dx,
    dz,
    length,
    w,
  } of g.segments) {
    if (kind !== 'road' && kind !== 'avenue') continue
    const margin = kind === 'road' ? 5.2 : 3.2
    const r = w / 2 + margin
    plot(
      Math.min(x, x1) - r,
      Math.min(z, z1) - r,
      Math.max(x, x1) + r,
      Math.max(z, z1) + r,
      253,
      (u, v) => {
        const t = clamp(((u - x) * dx + (v - z) * dz) / (length * length), 0, 1)
        const distance = Math.hypot(u - x - dx * t, v - z - dz * t)
        return 1 - (distance - w * 0.5) / margin
      },
    )
  }
  const tex = new T.DataTexture(pixels, n, n, T.RedFormat)
  tex.magFilter = T.LinearFilter
  tex.minFilter = T.LinearMipmapLinearFilter
  tex.generateMipmaps = true
  tex.needsUpdate = true
  return tex
}

// The district map stops where the visitor stops. A loose belt of groves extends
// beyond it so that flight over the outskirts has a continuous horizon.
export function groves(p: Pen) {
  const rng = randomSource(p.city.seed + 572)
  for (let side = 0; side < 4; side++) {
    for (let i = 0; i < 61; i++) {
      const cross = (rng() - 0.5) * 1190
      const near = rng()
      const away = 461 + near * near * 174
      const base = side > 1 ? -away : away
      const count = 2 + Math.floor(rng() * 6)
      const spread = 8 + near * 22
      for (let j = 0; j < count; j++) {
        const x = (side % 2 ? cross : base) + (rng() - 0.5) * spread * 1.81
        const z = (side % 2 ? base : cross) + (rng() - 0.5) * spread
        if (Math.max(Math.abs(x), Math.abs(z)) < 553 && p.ground.busy(x, z, 4.5)) continue
        const h = 6 + rng() * 9 + near * 6,
          w = h * (0.65 + rng() * 0.72)
        const yaw = rng() * 6.28
        const palette = p.palette.trees
        const c = palette[Math.floor(rng() * Math.min(palette.length, 6))]
        p.add('trunk', x, h * 0.31, z, h * 0.054, h * 0.62, h * 0.054, '#59422d', yaw, 'bark')
        p.add(
          'leaves',
          x,
          h * 0.66,
          z,
          w,
          h * 0.88,
          w * 0.96,
          c,
          yaw,
          'leaves',
          rng() * 0.42 - 0.21,
        )
        if (away < 530) p.shadow(x, z, w * 1.35, w * 1.1, 0.087)
      }
    }
  }
}
