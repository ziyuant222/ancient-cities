export type Point = [number, number]

export type SegmentLike = {
  a: Point
  b: Point
  dx: number
  dz: number
  length: number
  w: number
  kind: string
}

export type ZoneLike = {
  kind: string
  rect: [number, number, number, number]
}

export type GroundLike = {
  segments: SegmentLike[]
  streams: SegmentLike[]
  ponds?: Point[][]
  plan: {
    zones?: ZoneLike[]
    lakes?: Point[][]
  }
}

export type RegionWeights = {
  market: number
  street: number
  woods: number
  water: number
  night: number
}

export type AmbientLayer = 'market' | 'street' | 'woods' | 'water' | 'night'
export const AMBIENT_LAYERS: AmbientLayer[] = ['market', 'street', 'woods', 'water', 'night']

export const DUCK_LEVEL = 0.38
export const DUCK_ATTACK = 0.16
export const DUCK_RELEASE = 0.95
export const HOOF_MIN_SPEED = 0.25

const clamp01 = (value: number) => Math.min(1, Math.max(0, value))

export function smoothstep(edge0: number, edge1: number, value: number) {
  if (edge0 === edge1) return value < edge0 ? 0 : 1
  const t = clamp01((value - edge0) / (edge1 - edge0))
  return t * t * (3 - 2 * t)
}

function segmentDistance(segment: SegmentLike, x: number, z: number) {
  const lengthSq = segment.length * segment.length
  const t =
    lengthSq > 0
      ? clamp01(((x - segment.a[0]) * segment.dx + (z - segment.a[1]) * segment.dz) / lengthSq)
      : 0
  return Math.hypot(x - segment.a[0] - segment.dx * t, z - segment.a[1] - segment.dz * t)
}

function pointInPolygon(polygon: Point[], x: number, z: number) {
  let inside = false
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [ax, az] = polygon[i]
    const [bx, bz] = polygon[j]
    if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) inside = !inside
  }
  return inside
}

function polygonDistance(polygon: Point[], x: number, z: number) {
  if (polygon.length < 2) return Infinity
  if (pointInPolygon(polygon, x, z)) return 0
  let best = Infinity
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[j]
    const b = polygon[i]
    const dx = b[0] - a[0]
    const dz = b[1] - a[1]
    const lengthSq = dx * dx + dz * dz
    const t = lengthSq > 0 ? clamp01(((x - a[0]) * dx + (z - a[1]) * dz) / lengthSq) : 0
    best = Math.min(best, Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t))
  }
  return best
}

function rectEdgeDistance(rect: [number, number, number, number], x: number, z: number) {
  const [rx, rz, w, d] = rect
  if (x < rx || x > rx + w || z < rz || z > rz + d) return -1
  return Math.min(x - rx, rx + w - x, z - rz, rz + d - z)
}

/**
 * Spatial mix of ground-level ambience. Weights are listener-local and
 * intentionally sparse: an ordinary residential ward only gets a faint wind
 * bed, while markets, tree-lined avenues and water banks rise above it.
 */
export function sampleRegions(
  ground: GroundLike,
  x: number,
  z: number,
  night: number,
): RegionWeights {
  const n = clamp01(night)
  let market = 0
  let street = 0.1
  let woods = 0

  for (const zone of ground.plan?.zones ?? []) {
    const edge = rectEdgeDistance(zone.rect, x, z)
    if (edge < 0) continue
    if (zone.kind === 'bazaar') {
      market = Math.max(market, 0.45 + 0.55 * smoothstep(0, 60, edge))
    } else if (zone.kind === 'forest' || zone.kind === 'park' || zone.kind === 'garden') {
      woods = Math.max(woods, 0.72 + 0.28 * smoothstep(0, 30, edge))
    }
  }

  for (const segment of ground.segments ?? []) {
    if (segment.kind === 'avenue') {
      const d = segmentDistance(segment, x, z)
      const half = segment.w * 0.5
      const weight = 1 - smoothstep(half * 0.5, half + 26, d)
      street = Math.max(street, weight)
      woods = Math.max(woods, weight * 0.18)
    } else if (segment.kind === 'road') {
      const d = segmentDistance(segment, x, z)
      const half = segment.w * 0.5
      const weight = 0.62 * (1 - smoothstep(half * 0.5, half + 20, d))
      street = Math.max(street, weight)
      woods = Math.max(woods, weight * 0.14)
    } else if (segment.kind === 'causeway') {
      const d = segmentDistance(segment, x, z)
      const half = segment.w * 0.5
      street = Math.max(street, 0.55 * (1 - smoothstep(half * 0.5, half + 18, d)))
      woods = Math.max(woods, 0.7 * (1 - smoothstep(half * 0.5, half + 22, d)))
    }
  }

  let waterDistance = Infinity
  for (const stream of ground.streams ?? [])
    waterDistance = Math.min(
      waterDistance,
      Math.max(0, segmentDistance(stream, x, z) - stream.w * 0.5),
    )
  for (const lake of [...(ground.plan?.lakes ?? []), ...(ground.ponds ?? [])])
    waterDistance = Math.min(waterDistance, polygonDistance(lake, x, z))
  let water = 0
  if (waterDistance !== Infinity) {
    water = 1 - smoothstep(0, 34, waterDistance)
    woods = Math.max(woods, 0.22 * (1 - smoothstep(0, 24, waterDistance)))
  }

  const rawWoods = woods
  market *= 1 - 0.45 * n
  woods *= 1 - 0.55 * n
  street *= 1 - 0.12 * n
  const nightLayer = n * clamp01(0.2 + 0.55 * rawWoods + 0.35 * water)

  return {
    market: clamp01(market),
    street: clamp01(street),
    woods: clamp01(woods),
    water: clamp01(water),
    night: clamp01(nightLayer),
  }
}

/** Ground sounds fall away as the camera climbs; at 300 m only a trace remains. */
export function groundAttenuation(height: number) {
  const h = Math.max(0, Number.isFinite(height) ? height : 0)
  return 1 / (1 + Math.pow(h / 42, 1.55))
}

/** Faint wind plus one local detail; incidental avenue birds stay below admission. */
export function ambientTargets(
  weights: RegionWeights,
  height: number,
  previous?: AmbientLayer,
): Record<AmbientLayer, number> {
  const attenuation = groundAttenuation(height)
  const targets = { market: 0, street: 0.07 * attenuation, woods: 0, water: 0, night: 0 }
  let selected: AmbientLayer | undefined
  let best = 0.25
  for (const layer of ['market', 'water', 'night', 'woods'] as const) {
    if (weights[layer] > best) {
      selected = layer
      best = weights[layer]
    }
  }
  // Retain a still-local sound unless the challenger is meaningfully stronger.
  if (
    previous &&
    previous !== 'street' &&
    weights[previous] > 0.22 &&
    weights[previous] + 0.15 >= best
  )
    selected = previous
  if (selected) targets[selected] = weights[selected] * attenuation
  return targets
}

/** Independent arrangements are alternatives, not compatible musical stems. */
export function musicTargets(night: number, previous: 'day' | 'night' = 'day') {
  const level = clamp01(night)
  const selected = previous === 'day' ? level >= 0.6 : level > 0.4
  return selected ? { day: 0, night: 1 } : { day: 1, night: 0 }
}

export function hoofCadence(speed: number) {
  const s = Math.abs(Number.isFinite(speed) ? speed : 0)
  if (s <= HOOF_MIN_SPEED) return 0
  return Math.min(3.4, 0.95 + s * 0.19)
}

export function hoofGain(speed: number) {
  const s = Math.abs(Number.isFinite(speed) ? speed : 0)
  if (s <= HOOF_MIN_SPEED) return 0
  return clamp01(0.18 + 0.62 * Math.min(1, s / 12))
}
