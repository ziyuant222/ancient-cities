import * as T from 'three'
import type { Finish } from './surfaces'

// A static irradiance field for night walks. Bake the falloff of every window
// and paper lantern at four elevations. One filtered lookup lights the visible
// geometry (including moving figures) without a point-light loop per fragment.
const dim = 1024
const levels = [0.15, 4, 9, 16]
type Source = { x: number; y: number; z: number; power: number; infill: boolean }
export class Lanterns {
  private sources: Source[] = []
  private data?: Uint8Array
  private grid?: T.DataTexture
  private detailed = false
  record(m: T.Matrix4, mat: Finish, infill: boolean) {
    const e = m.elements
    const x = e[12],
      y = e[13],
      z = e[14]
    const seed = x * 0.0512 + y * 0.746 + z * 0.061
    const lit = seed - Math.floor(seed) > 0.34
    if (mat !== 'lantern' && !lit) return
    const size = Math.max(Math.abs(e[0]), Math.abs(e[2]), Math.abs(e[8]), Math.abs(e[10]))
    const power =
      mat === 'lantern'
        ? 12.33 * Math.min(1, size * 1.38)
        : Math.min(3.21, size * Math.abs(e[5]) * 0.269)
    if (power > 0.11) this.sources.push({ x, y, z, power, infill })
  }
  origin = new T.Vector3()
  readonly lightMap = { value: null as T.DataTexture | null }
  field(detail: boolean, x = 0, y = 0, z = 0) {
    const cx = Math.round(x / 384) * 384,
      cz = Math.round(z / 384) * 384,
      cy = Math.round(y / 4) * 4
    if (
      this.grid &&
      detail === this.detailed &&
      this.origin.x === cx &&
      this.origin.z === cz &&
      this.origin.y === cy
    )
      return this.grid
    this.origin.set(cx, cy, cz)
    this.detailed = detail
    const data = (this.data ??= new Uint8Array(dim * dim * 4))
    data.fill(0)
    for (const light of this.sources) {
      if (!detail && light.infill) continue
      if (Math.abs(light.x - this.origin.x) > 524 || Math.abs(light.z - this.origin.z) > 524)
        continue
      const cx = dim * 0.5 + light.x - this.origin.x - 0.5,
        cz = dim * 0.5 + light.z - this.origin.z - 0.5
      const r = light.power > 4 ? 11 : 8
      const minX = Math.max(0, Math.ceil(cx - r)),
        maxX = Math.min(dim - 1, Math.floor(cx + r))
      const minZ = Math.max(0, Math.ceil(cz - r)),
        maxZ = Math.min(dim - 1, Math.floor(cz + r))
      for (let k = 0; k < 4; k++) {
        const h = levels[k] + this.origin.y - light.y
        if (Math.abs(h) > r) continue
        for (let i = minZ; i <= maxZ; i++) {
          const row = (i - cz) ** 2 + h * h
          for (let j = minX; j <= maxX; j++) {
            const dd = (j - cx) ** 2 + row
            if (dd >= r * r) continue
            const attenuation = (1 - dd / (r * r)) ** 2
            const idx = (i * dim + j) * 4 + k
            data[idx] = Math.min(
              255,
              data[idx] + Math.round((light.power * 156 * attenuation) / (dd + 3)),
            )
          }
        }
      }
    }
    if (!this.grid) {
      this.grid = new T.DataTexture(data, dim, dim, T.RGBAFormat)
      this.grid.minFilter = this.grid.magFilter = T.LinearFilter
      this.grid.name = '灯火'
    }
    this.lightMap.value = this.grid
    this.grid.needsUpdate = true
    return this.grid
  }
  dispose() {
    this.lightMap.value = null
    this.grid?.dispose()
  }
}
