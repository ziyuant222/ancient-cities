import type { City, Plan, Point, Site, Way } from '../types'
import { lots, starterPlan } from '../catalog.mjs'
import { clamp, radians } from './geometry'
type Segment = {
  a: Point
  b: Point
  dx: number
  dz: number
  length: number
  w: number
  kind: Way['kind']
}
export function contains(poly: Point[], x: number, z: number) {
  let inside = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ax, az] = poly[i],
      [bx, bz] = poly[j]
    if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) inside = !inside
  }
  return inside
}
export function segDistance(s: Segment, x: number, z: number) {
  const t = clamp(((x - s.a[0]) * s.dx + (z - s.a[1]) * s.dz) / (s.length * s.length), 0, 1)
  return Math.hypot(x - s.a[0] - s.dx * t, z - s.a[1] - s.dz * t)
}
export function insideLot(f: Site, x: number, z: number, pad = 0) {
  const yaw = (f.angle ?? 0) * radians,
    c = Math.cos(yaw),
    s = Math.sin(yaw),
    sc = f.size ?? 1
  const dx = x - f.at[0],
    dz = z - f.at[1],
    [w, d] = lots[f.kind]
  return (
    Math.abs(dx * c - dz * s) < w * 0.5 * sc + pad && Math.abs(dx * s + dz * c) < d * 0.5 * sc + pad
  )
}
type Rect = { x: number; z: number; c: number; s: number; w: number; d: number }
export class Ground {
  plan: Plan
  segments: Segment[] = []
  streams: Segment[] = []
  obstacles = new Map<number, Rect[]>()
  bridges: {
    x: number
    z: number
    angle: number
    width: number
    len: number
    high: (t: number) => number
  }[] = []
  constructor(public city: City) {
    this.plan = city.plan ?? (starterPlan(city.theme) as Plan)
    for (const way of this.plan.ways)
      for (let i = 1; i < way.points.length; i++) {
        const a = way.points[i - 1],
          b = way.points[i],
          dx = b[0] - a[0],
          dz = b[1] - a[1],
          length = Math.hypot(dx, dz)
        const seg = { a, b, dx, dz, length, w: way.width, kind: way.kind }
        this.segments.push(seg)
        if (way.kind === 'river' || way.kind === 'moat') this.streams.push(seg)
      }
  }
  wet(x: number, z: number, pad = 0) {
    return (
      this.streams.some((s) => segDistance(s, x, z) < s.w / 2 + pad) ||
      this.plan.lakes.some((l) => contains(l, x, z))
    )
  }
  busy(x: number, z: number, pad = 0) {
    return (
      this.city.sites.some((s) => insideLot(s, x, z, pad)) ||
      this.segments.some((s) => segDistance(s, x, z) < s.w / 2 + pad) ||
      this.plan.lakes.some((l) => contains(l, x, z))
    )
  }
  collision(x: number, z: number, w: number, d: number, yaw: number) {
    const half = Math.max(w, d) * 0.72 + 1
    const rect = { x, z, w: w / 2 + 0.42, d: d / 2 + 0.42, c: Math.cos(yaw), s: Math.sin(yaw) }
    for (let u = Math.floor((x - half) / 16); u <= Math.floor((x + half) / 16); u++)
      for (let v = Math.floor((z - half) / 16); v <= Math.floor((z + half) / 16); v++) {
        const k = u + v * 1024
        if (!this.obstacles.has(k)) this.obstacles.set(k, [])
        this.obstacles.get(k)!.push(rect)
      }
  }
  height(x: number, z: number) {
    if (Math.abs(x) > 500 || Math.abs(z) > 500) return null
    for (const path of this.bridges) {
      const dx = x - path.x,
        dz = z - path.z,
        c = Math.cos(path.angle),
        s = Math.sin(path.angle)
      const t = (dx * s + dz * c) / path.len
      if (Math.abs(dx * c - dz * s) < path.width / 2 - 0.28 && Math.abs(t) <= 0.5)
        return path.high(t)
    }
    const collides = this.obstacles
      .get(Math.floor(x / 16) + Math.floor(z / 16) * 1024)
      ?.some(
        ({ x: cx, z: cz, w, d, c, s }) =>
          Math.abs((x - cx) * c - (z - cz) * s) < w && Math.abs((x - cx) * s + (z - cz) * c) < d,
      )
    if (collides || this.wet(x, z)) return null
    return 0.1
  }
}
