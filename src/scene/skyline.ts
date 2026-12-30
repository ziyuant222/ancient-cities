import type { Matrix4 } from 'three'
import { clamp } from './geometry'
import type { Ground } from './plan'
import type { Point } from '../types'

// Elevations come from the same instanced geometry as the rendered city. Include the
// eaves, defensive walls and trees; a navigable gate is still solid to a descending bird.
// Allocate 128 m tiles on demand, retaining 2 m precision across a metro-sized plan.
const index = (n: number) => Math.floor(n * 0.5)
export class Skyline {
  private pages = new Map<number, Float32Array>()
  constructor(private ground?: Ground) {}
  raise(x0: number, z0: number, x1: number, z1: number, h: number) {
    const a = index(x0),
      b = index(z0),
      c = index(x1),
      d = index(z1)
    for (let j = b >> 6; j <= d >> 6; j++)
      for (let i = a >> 6; i <= c >> 6; i++) {
        const key = j * 1024 + i
        let tile = this.pages.get(key)
        if (!tile) {
          tile = new Float32Array(4096)
          this.pages.set(key, tile)
        }
        const left = Math.max(a, 64 * i) - 64 * i,
          right = Math.min(c, 64 * i + 63) - 64 * i
        for (let v = Math.max(b, 64 * j); v <= Math.min(d, 64 * j + 63); v++) {
          const row = (v & 63) * 64
          for (let k = row + left; k <= row + right; k++) if (h > tile[k]) tile[k] = h
        }
      }
  }
  record(m: Matrix4, roof: boolean, tree: boolean) {
    const b = m.elements
    const h =
      b[13] +
      Math.abs(b[5]) * (roof ? 1.16 : tree ? 0.74 : 0.5) +
      0.5 * (Math.abs(b[1]) + Math.abs(b[9]))
    if (h < 1.9) return
    const w = (Math.abs(b[0]) + Math.abs(b[4]) + Math.abs(b[8])) * (tree ? 0.57 : 0.5) + 0.53
    const d = (Math.abs(b[2]) + Math.abs(b[6]) + Math.abs(b[10])) * (tree ? 0.57 : 0.5) + 0.53
    this.raise(b[12] - w, b[14] - d, b[12] + w, b[14] + d, h)
  }
  at(x: number, z: number) {
    const u = index(x),
      v = index(z)
    return Math.max(
      this.ground?.elevation(x, z) ?? 0,
      this.pages.get((v >> 6) * 1024 + (u >> 6))?.[(v & 63) * 64 + (u & 63)] ?? 0,
    )
  }
  floor(x: number, z: number, yaw: number) {
    let safe = 3.8
    const s = Math.sin(yaw),
      c = Math.cos(yaw)
    for (let t = -6; t <= 15; t += 2) {
      for (const j of [-2, 0, 2]) {
        const h = this.at(x - t * s + j * c, z - t * c - j * s)
        safe = Math.max(safe, h + 2.45 - Math.max(0, Math.abs(t) - 4) * 0.74)
      }
    }
    return safe
  }
}

export function landing(g: Ground, x: number, z: number, yaw: number): Point | undefined {
  // Prefer a strip long enough for a horse to stand and to start moving. Keep a fallback
  // if a narrow bridge is all that is available. Never teleport onto a roof or water.
  const a = Math.sin(yaw),
    b = Math.cos(yaw)
  let backup: Point | undefined
  for (let d = 0; d <= 321; d += 1.28) {
    const m = Math.max(1, Math.ceil(d * 3.5))
    for (let j = 0; j < m; j++) {
      const angle = j * ((2 * Math.PI) / m) + yaw
      const X = x + d * Math.sin(angle),
        Z = z + d * Math.cos(angle)
      const y = g.height(X, Z)
      if (y === null) continue
      if (!backup) backup = [X, Z]
      if (
        g.canStep(X - a * 1.49, Z - b * 1.49, y) &&
        g.canStep(X + a * 0.68, Z + b * 0.68, y) &&
        g.canStep(X + b * 0.38, Z - a * 0.38, y) &&
        g.canStep(X - b * 0.38, Z + a * 0.38, y)
      )
        return [X, Z]
    }
    if (d > 12 && backup) return backup
  }
  if (backup) return backup
  const [u, v] = g.city.walk
  if (g.height(u, v) !== null) return [u, v]
  // A community draft can have an underwater starting point. Never invent a floor.
  return undefined
}
