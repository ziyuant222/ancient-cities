// Interpretive street-life staging for Chang'an. Figures, clustered pacing and
// stopping points are design choices, not an estimate of Tang population.
//
// The imperial avenue keeps its processional centre clear. Trade and pilgrimage
// circulation uses side lanes, ward gates, the market's east gates and the
// outer bridges. All coordinates are metres in the city plan and are sampled
// against Ground.height/canStep in tests/streetlife.test.mjs.

export type StreetPath = {
  id: string
  place: 'market' | 'bridge' | 'temple' | 'ward' | 'street'
  flow: 'trade' | 'commute' | 'pilgrim'
  points: [number, number][]
  closed: boolean
  count: number
  groups: number
  radius: number
  halfWidth: number
}

export type StreetStation = {
  id: string
  cluster: string
  x: number
  z: number
  yaw: number
  task: 'stand' | 'watch' | 'browse'
  guard?: boolean
}

const face = (x: number, z: number, tx: number, tz: number) => Math.atan2(tx - x, tz - z)

// Closed, one-way loops so a group has a clear direction of travel and never
// turns around in the middle of a gate or road.
export const paths: StreetPath[] = [
  {
    id: 'xishi-east-loop',
    place: 'market',
    flow: 'trade',
    points: [
      [-2955, 844],
      [-2646.5, 844],
      [-2552, 844],
      [-2552, 1176],
      [-2646.5, 1176],
      [-2955, 1176],
    ],
    closed: true,
    count: 18,
    groups: 2,
    radius: 3.5,
    halfWidth: 0.8,
  },
  {
    id: 'cien-ward-loop',
    place: 'temple',
    flow: 'pilgrim',
    points: [
      [2006, 3797],
      [2006, 4343],
      [2552, 4343],
      [2552, 3797],
    ],
    closed: true,
    count: 20,
    groups: 2,
    radius: 3.5,
    halfWidth: 0.8,
  },
]

const rawStations: StreetStation[] = []
function put(
  id: string,
  cluster: string,
  x: number,
  z: number,
  tx: number,
  tz: number,
  task: StreetStation['task'] = 'stand',
  guard = false,
) {
  rawStations.push({ id, cluster, x, z, yaw: face(x, z, tx, tz), task, guard })
}

// West Market east gates: porters and customers gather just inside and outside
// the two gateways, leaving the central passage clear.
put('xishi-gate-1', 'xishi-gate', -2618, 838, -2646.5, 844)
put('xishi-gate-2', 'xishi-gate', -2618, 850, -2646.5, 844)
put('xishi-gate-3', 'xishi-gate', -2672, 838, -2640, 844)
put('xishi-gate-4', 'xishi-gate', -2672, 850, -2640, 844)
put('xishi-gate-5', 'xishi-gate', -2618, 1170, -2646.5, 1176)
put('xishi-gate-6', 'xishi-gate', -2618, 1182, -2646.5, 1176)
put('xishi-gate-7', 'xishi-gate', -2672, 1170, -2640, 1176, 'stand', true)
put('xishi-gate-8', 'xishi-gate', -2672, 1182, -2640, 1176, 'stand', true)
put('xishi-avenue-1', 'xishi-avenue', -2527, 900, -2600, 870)
put('xishi-avenue-2', 'xishi-avenue', -2527, 950, -2600, 930)
put('xishi-avenue-3', 'xishi-avenue', -2527, 1080, -2600, 1100)
put('xishi-avenue-4', 'xishi-avenue', -2527, 1130, -2600, 1160)

// Zhuque Five Bridges: onlookers stay on the approaches and banks, not the
// ceremonial middle bridge or the avenue centre.
put('zhuque-bridge-1', 'zhuque-bridge', 40, 1608, 0, 1640)
put('zhuque-bridge-2', 'zhuque-bridge', 46, 1608, 0, 1640)
put('zhuque-bridge-3', 'zhuque-bridge', 40, 1672, 0, 1640)
put('zhuque-bridge-4', 'zhuque-bridge', 46, 1672, 0, 1640)
put('zhuque-bridge-5', 'zhuque-bridge', -40, 1608, 0, 1640)
put('zhuque-bridge-6', 'zhuque-bridge', -46, 1672, 0, 1640)

// Cien temple: a queue outside the south gate, visitors under the gate
// passage and worshippers spaced around the pagoda at its clear ring.
put('cien-gate-1', 'cien-gate', 2218, 4360, 2234.5, 4312)
put('cien-gate-2', 'cien-gate', 2224, 4362, 2234.5, 4312)
put('cien-gate-3', 'cien-gate', 2244, 4362, 2234.5, 4312)
put('cien-gate-4', 'cien-gate', 2250, 4360, 2234.5, 4312)
put('cien-gate-5', 'cien-gate', 2212, 4354, 2234.5, 4312)
put('cien-gate-6', 'cien-gate', 2256, 4354, 2234.5, 4312)
put('cien-gate-8', 'cien-gate', 2262, 4364, 2234.5, 4312)
put('cien-forecourt-1', 'cien-forecourt', 2212, 4314, 2234.5, 4308)
put('cien-forecourt-2', 'cien-forecourt', 2258, 4314, 2234.5, 4308)
put('cien-forecourt-3', 'cien-forecourt', 2206, 4316, 2234.5, 4308)
put('cien-forecourt-4', 'cien-forecourt', 2264, 4316, 2234.5, 4308)
for (const [i, angle] of [0, 30, 60, 120, 150, 180, 210, 240, 270].entries()) {
  const r = (angle * Math.PI) / 180,
    x = 2110 + Math.cos(r) * 30,
    z = 4080 + Math.sin(r) * 30,
    watch = [210, 240, 270, 300].includes(angle)
  put(
    'cien-pagoda-' + String(i + 1).padStart(2, '0'),
    'cien-pagoda',
    x,
    z,
    2110,
    4080,
    watch ? 'watch' : 'stand',
  )
}
put('cien-north-1', 'cien-north', 1982, 3812, 2006, 3817)
put('cien-north-2', 'cien-north', 1988, 3803, 2006, 3817, 'stand', true)
put('cien-north-3', 'cien-north', 2022, 3803, 2006, 3817)
put('cien-north-4', 'cien-north', 2022, 3812, 2006, 3817, 'stand', true)
put('ward-south-1', 'ward-south', 1980, 4337, 2006, 4323)
put('ward-south-2', 'ward-south', 2022, 4337, 2006, 4323, 'stand', true)
put('ward-south-3', 'ward-south', 1972, 4332, 2006, 4323)
put('x2540-corner-1', 'x2540-corner', 2496, 4328, 2540, 4350)
put('x2540-corner-2', 'x2540-corner', 2582, 4328, 2540, 4350)
put('x2540-corner-3', 'x2540-corner', 2496, 4374, 2540, 4350)
put('x2540-corner-4', 'x2540-corner', 2582, 4374, 2540, 4350)
put('x2540-corner-5', 'x2540-corner', 2488, 4310, 2540, 4350)
put('x2540-corner-6', 'x2540-corner', 2598, 4310, 2540, 4350)
put('x2540-corner-7', 'x2540-corner', 2488, 4392, 2540, 4350)
put('x2540-corner-8', 'x2540-corner', 2585, 4390, 2540, 4350)
// The ordinary cross-street north of the temple: waiting porters, vendors
// and neighbours gather on the four corners, leaving both carriage bands clear.
put('x2540-north-1', 'x2540-north', 2482, 3768, 2540, 3790)
put('x2540-north-2', 'x2540-north', 2482, 3810, 2540, 3790)
put('x2540-north-3', 'x2540-north', 2478, 3836, 2540, 3790, 'browse')
put('x2540-north-4', 'x2540-north', 2600, 3760, 2540, 3790)
put('x2540-north-5', 'x2540-north', 2608, 3776, 2540, 3790)
put('x2540-north-6', 'x2540-north', 2600, 3824, 2540, 3790, 'browse')
put('x2540-north-7', 'x2540-north', 2600, 3862, 2540, 3790, 'stand', true)
put('x2540-north-8', 'x2540-north', 2582, 3856, 2540, 3790)
put('x2540-north-9', 'x2540-north', 2490, 3760, 2540, 3790)
put('x2540-north-10', 'x2540-north', 2486, 3858, 2540, 3790)
// West side of the 105 m avenue near the temple: travellers wait on the
// 18 m shoulder between the ward wall and the road, leaving the riding bands clear.
put('x1460-west-1', 'x1460-west', 1394, 3760, 1460, 3790, 'browse')
put('x1460-west-2', 'x1460-west', 1404, 3756, 1460, 3790)
put('x1460-west-3', 'x1460-west', 1404, 3816, 1460, 3790)
put('x1460-west-4', 'x1460-west', 1394, 4384, 1460, 4350)
put('x1460-west-5', 'x1460-west', 1404, 4384, 1460, 4350, 'browse')
put('x1460-west-6', 'x1460-west', 1404, 4312, 1460, 4350, 'stand', true)

export const stations: StreetStation[] = rawStations.sort((a, b) =>
  a.id < b.id ? -1 : a.id > b.id ? 1 : 0,
)

// Explicit performance contract. Existing 1315 route actors stay untouched;
// the 15 appended plan routes use the remaining validation headroom. Street
// paths and stations reuse the existing Citizen models and instanced batches,
// so no new geometry, material or per-person draw batch is introduced.
export const budget = {
  originalRoutes: 64,
  originalRoutePeople: 1315,
  addedPlanRoutes: 15,
  addedPlanRoutePeople: 125,
  maxPlanRoutes: 96,
  maxPlanRoutePeople: 1440,
  streetPaths: 2,
  streetPathPeople: 38,
  stations: 69,
  totalCitizens: 1547,
  newGeometry: 0,
  newMaterials: 0,
  drawcallDelta: 0,
}

type Geometry = {
  points: [number, number][]
  cumulative: number[]
  length: number
}
const geometries = new Map<StreetPath, Geometry>()

const subtract = (a: [number, number], b: [number, number]): [number, number] => [
  a[0] - b[0],
  a[1] - b[1],
]
const plus = (a: [number, number], b: [number, number]): [number, number] => [
  a[0] + b[0],
  a[1] + b[1],
]
const scaled = (a: [number, number], k: number): [number, number] => [a[0] * k, a[1] * k]
const length = (a: [number, number]) => Math.hypot(a[0], a[1])

function geometry(def: StreetPath): Geometry {
  const cached = geometries.get(def)
  if (cached) return cached
  const pts = def.points
  const n = pts.length
  const out: [number, number][] = []
  for (let i = 0; i < n; i++) {
    const prev = def.closed ? pts[(i - 1 + n) % n] : pts[Math.max(0, i - 1)],
      cur = pts[i],
      next = def.closed ? pts[(i + 1) % n] : pts[Math.min(n - 1, i + 1)]
    const a = subtract(cur, prev),
      b = subtract(next, cur)
    const al = length(a),
      bl = length(b)
    if (al < 1e-6 || bl < 1e-6) {
      out.push([cur[0], cur[1]])
      continue
    }
    const ua = scaled(a, 1 / al),
      ub = scaled(b, 1 / bl)
    const cross = ua[0] * ub[1] - ua[1] * ub[0]
    if (Math.abs(cross) < 1e-5) {
      out.push([cur[0], cur[1]])
      continue
    }
    const cut = Math.min(def.radius, al * 0.45, bl * 0.45)
    const p1 = subtract(cur, scaled(ua, cut)),
      p2 = plus(cur, scaled(ub, cut))
    const samples = 8
    for (let k = 0; k <= samples; k++) {
      const t = k / samples,
        u = 1 - t
      out.push([
        u * u * p1[0] + 2 * u * t * cur[0] + t * t * p2[0],
        u * u * p1[1] + 2 * u * t * cur[1] + t * t * p2[1],
      ])
    }
  }
  const closed = def.closed
  const points = closed ? [...out, out[0]] : out
  const cumulative = [0]
  for (let i = 1; i < points.length; i++) {
    const d = Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1])
    cumulative.push(cumulative[i - 1] + d)
  }
  const shape = { points, cumulative, length: cumulative.at(-1)! }
  geometries.set(def, shape)
  return shape
}

export function pathLength(def: StreetPath) {
  return geometry(def).length
}

// Distance is metres along the rounded loop; it wraps so callers can feed
// continuous time or a fixed phase without special casing the seam.
export function samplePath(def: StreetPath, distance: number) {
  const shape = geometry(def)
  const total = shape.length
  let d = distance % total
  if (d < 0) d += total
  const { points, cumulative } = shape
  let lo = 0,
    hi = points.length - 1
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1
    if (cumulative[mid] <= d) lo = mid
    else hi = mid
  }
  const a = points[lo],
    b = points[lo + 1] ?? points[0]
  const span = cumulative[lo + 1] - cumulative[lo] || 1
  const t = Math.max(0, Math.min(1, (d - cumulative[lo]) / span))
  return {
    x: a[0] + (b[0] - a[0]) * t,
    z: a[1] + (b[1] - a[1]) * t,
    yaw: Math.atan2(b[0] - a[0], b[1] - a[1]),
  }
}
