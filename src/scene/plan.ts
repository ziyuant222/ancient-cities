import type { City, Plan, Point, Site, Way } from '../types'
import { loess, type Loess } from './tang/relief'
import { lots, starterPlan, span } from '../catalog.mjs'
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
type Rect = { floor: number; x: number; z: number; c: number; s: number; w: number; d: number }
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
  terraces: {
    x: number
    z: number
    angle: number
    width: number
    len: number
    top: number
    round: boolean | 'octagon'
  }[] = []
  hills: ((x: number, z: number) => number)[] = []
  ponds: Point[][] = []
  approaches: Segment[] = []
  land?: Loess
  extent: number
  elevation(x: number, z: number) {
    return this.land?.at(x, z) ?? 0
  }
  constructor(public city: City) {
    this.extent = span(city)
    if (city.extent) this.land = loess()
    for (const site of city.sites) {
      if (!site.approach) continue
      const [u, w] = site.approach,
        a = (site.angle ?? 0) * radians,
        k = site.size ?? 1
      const dx = k * (u * Math.cos(a) + w * Math.sin(a)),
        dz = k * (w * Math.cos(a) - u * Math.sin(a))
      const length = Math.hypot(dx, dz)
      if (length < 0.1) continue
      this.approaches.push({
        a: site.at,
        b: [site.at[0] + dx, site.at[1] + dz],
        dx,
        dz,
        length,
        w: 9,
        kind: 'road',
      })
    }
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
      this.ponds.some((l) => contains(l, x, z)) ||
      this.plan.lakes.some((l) => contains(l, x, z))
    )
  }
  inApproach(x: number, z: number, pad = 0) {
    return this.approaches.some((s) => segDistance(s, x, z) < s.w * 0.5 + pad)
  }
  onRoute(x: number, z: number, pad = 0) {
    return (this.plan.routes ?? []).some(({ kind, from, to }) => {
      if (kind !== 'walk' && kind !== 'attendants') return false
      const u = to[0] - from[0],
        v = to[1] - from[1]
      const t = clamp(
        ((x - from[0]) * u + (z - from[1]) * v) / Math.max(0.001, u * u + v * v),
        0,
        1,
      )
      return (
        Math.hypot(x - from[0] - t * u, z - from[1] - t * v) < pad + (kind === 'walk' ? 1.51 : 0.61)
      )
    })
  }
  busy(x: number, z: number, pad = 0) {
    return (
      this.inApproach(x, z, pad) ||
      this.onRoute(x, z, pad) ||
      this.city.sites.some((s) => insideLot(s, x, z, pad)) ||
      this.segments.some((s) => segDistance(s, x, z) < s.w / 2 + pad) ||
      this.ponds.some((l) => contains(l, x, z)) ||
      this.plan.lakes.some((l) => contains(l, x, z))
    )
  }
  collision(x: number, z: number, w: number, d: number, yaw: number, floor = 0) {
    const rect = {
      x,
      z,
      floor,
      w: w / 2 + 0.42,
      d: d / 2 + 0.42,
      c: Math.cos(yaw),
      s: Math.sin(yaw),
    }
    const dx = Math.abs(rect.c) * rect.w + Math.abs(rect.s) * rect.d
    const dz = Math.abs(rect.s) * rect.w + Math.abs(rect.c) * rect.d
    for (let u = Math.floor((x - dx) / 16); u <= Math.floor((x + dx) / 16); u++)
      for (let v = Math.floor((z - dz) / 16); v <= Math.floor((z + dz) / 16); v++) {
        const k = u + v * 1024
        if (!this.obstacles.has(k)) this.obstacles.set(k, [])
        this.obstacles.get(k)!.push(rect)
      }
  }
  nearby(x: number, z: number, r: number) {
    const seen = new Set<Rect>()
    for (let u = Math.floor((x - r) / 16); u <= Math.floor((x + r) / 16); u++) {
      for (let v = Math.floor((z - r) / 16); v <= Math.floor((z + r) / 16); v++) {
        const cell = this.obstacles.get(u + v * 1024)
        if (cell) for (const b of cell) seen.add(b)
      }
    }
    return seen
  }
  height(x: number, z: number) {
    if (Math.abs(x) > this.extent || Math.abs(z) > this.extent) return null
    // Stair ramps and decks can span water. Storeys above the walker do not seal the gate below.
    let floor: number | null = null
    for (const path of this.bridges) {
      const dx = x - path.x,
        dz = z - path.z,
        c = Math.cos(path.angle),
        s = Math.sin(path.angle)
      const t = (dx * s + dz * c) / path.len
      if (Math.abs(dx * c - dz * s) < path.width / 2 - 0.28 && Math.abs(t) <= 0.500001) {
        floor = path.high(t)
        break
      }
    }
    if (floor === null) {
      for (const slab of this.terraces) {
        const dx = x - slab.x,
          dz = z - slab.z,
          c = Math.cos(slab.angle),
          s = Math.sin(slab.angle)
        const inside =
          slab.round === 'octagon'
            ? Math.hypot(dx, dz) *
                Math.cos(
                  Math.atan2(dz, dx) +
                    slab.angle -
                    (Math.round((Math.atan2(dz, dx) + slab.angle) / (Math.PI / 4)) * Math.PI) / 4,
                ) <
              slab.width * 0.5 * Math.cos(Math.PI / 8)
            : slab.round
              ? Math.hypot(dx, dz) < slab.width * 0.5
              : Math.abs(dx * c - dz * s) < slab.width * 0.5 &&
                Math.abs(dx * s + dz * c) < slab.len * 0.5
        if (inside) floor = Math.max(floor ?? 0, slab.top)
      }
    }
    if (floor === null && this.wet(x, z)) return null
    let y = floor ?? this.elevation(x, z) + 0.1
    if (floor === null) for (const hill of this.hills) y = Math.max(y, hill(x, z))
    const collides = this.obstacles
      .get(Math.floor(x / 16) + Math.floor(z / 16) * 1024)
      ?.some(
        ({ x: cx, z: cz, w, d, c, s, floor }) =>
          floor < y + 1.85 &&
          Math.abs((x - cx) * c - (z - cz) * s) < w &&
          Math.abs((x - cx) * s + (z - cz) * c) < d,
      )
    return collides ? null : y
  }
  canStep(x: number, z: number, from: number) {
    const y = this.height(x, z)
    return y !== null && Math.abs(y - from) < 0.89
  }
}
