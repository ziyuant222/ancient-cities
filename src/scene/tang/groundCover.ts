import * as T from 'three'
import type { Pen } from '../pen'
import { Ground, contains, segDistance } from '../plan'

// These are visual ground details, not archaeological objects or colliders.
// 3 opaque draws; at capacity 140,800 triangles / 238,400 transformed vertices.
// The 56 template vertices and fixed instance buffers are never rebuilt on a frame.
export const coverBudget = {
  radius: 90,
  altitude: 100,
  step: 8,
  grass: 7200,
  dry: 2400,
  litter: 1400,
} as const
export const coverCacheLimit = 32768

const smooth = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
const mod289 = (n: number) => ((n % 289) + 289) % 289
function soilHash(x: number, z: number) {
  const a = mod289(x),
    b = mod289(z)
  const h = mod289((a * 34 + 1) * a + b)
  return mod289((h * 34 + 1) * h) / 289
}
function soilNoise(x: number, z: number) {
  const u = Math.floor(x),
    v = Math.floor(z)
  const a = smooth(0, 1, x - u),
    b = smooth(0, 1, z - v)
  const low = soilHash(u, v) * (1 - a) + soilHash(u + 1, v) * a
  const high = soilHash(u, v + 1) * (1 - a) + soilHash(u + 1, v + 1) * a
  return low * (1 - b) + high * b
}

// Shared with the terrain shader: R is bare soil, never G (projected shade).
// Integer polynomial hashing stays exactly representable in GLSL float, unlike
// a sin-based hash whose CPU/GPU precision can produce different grass patches.
export function groundCoverSoil(x: number, z: number, packed: number) {
  return smooth(
    0.42,
    0.72,
    packed + 0.12 * (soilNoise(x / 6, z / 6) - 0.5) + 0.05 * (soilNoise(x / 1.7, z / 1.7) - 0.5),
  )
}
export const groundCoverGLSL = `
float gcHash(vec2 p) {
  p=mod(p,289.);
  float h=mod((p.x*34.+1.)*p.x+p.y,289.);
  return mod((h*34.+1.)*h,289.)/289.;
}
float gcNoise(vec2 p) {
  vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(gcHash(i),gcHash(i+vec2(1.,0.)),f.x),
    mix(gcHash(i+vec2(0.,1.)),gcHash(i+vec2(1.,1.)),f.x),f.y);
}
float groundCoverSoil(vec2 p,float packed) {
  return smoothstep(.42,.72,packed+.12*(gcNoise(p/6.)-.5)+.05*(gcNoise(p/1.7)-.5));
}
`

export type Field = { sample: (x: number, z: number) => number }
export function coverField(g: CanvasRenderingContext2D) {
  const width = g.canvas.width,
    height = g.canvas.height
  const size = Math.min(1536, width, height)
  // getImageData is read exactly once; only the compact R array survives.
  const image = g.getImageData(0, 0, width, height).data
  const red = new Uint8Array(size * size)
  for (let v = 0; v < size; v++)
    for (let u = 0; u < size; u++) {
      let total = 0,
        count = 0
      for (let y = Math.floor((v * height) / size); y < Math.floor(((v + 1) * height) / size); y++)
        for (
          let x = Math.floor((u * width) / size);
          x < Math.floor(((u + 1) * width) / size);
          x++
        ) {
          total += image[(y * width + x) * 4]
          count++
        }
      red[v * size + u] = Math.round(total / count)
    }
  return {
    size,
    red,
    sample(x: number, z: number) {
      if (Math.abs(x) > 6000 || Math.abs(z) > 6000) return 1
      const u = Math.max(0, Math.min(size - 1, (x / 12000 + 0.5) * size - 0.5))
      const v = Math.max(0, Math.min(size - 1, (z / 12000 + 0.5) * size - 0.5))
      const a = Math.floor(u),
        b = Math.floor(v)
      const c = Math.min(size - 1, a + 1),
        d = Math.min(size - 1, b + 1)
      const low = red[b * size + a] * (1 - u + a) + red[b * size + c] * (u - a)
      const high = red[d * size + a] * (1 - u + a) + red[d * size + c] * (u - a)
      return (low * (1 - v + b) + high * (v - b)) / 255
    },
  }
}

type Bridge = Ground['bridges'][number]
type Terrace = Ground['terraces'][number]
function onBridge(b: Bridge, x: number, z: number) {
  const dx = x - b.x,
    dz = z - b.z
  const c = Math.cos(b.angle),
    s = Math.sin(b.angle)
  const t = (dx * s + dz * c) / Math.max(0.01, b.len)
  return (
    Math.abs(dx * c - dz * s) <= b.width * 0.5 + 0.2 &&
    Math.abs(t) <= 0.5 + 0.2 / Math.max(0.01, b.len)
  )
}
function onTerrace(s: Terrace, x: number, z: number) {
  const dx = x - s.x,
    dz = z - s.z
  const c = Math.cos(s.angle),
    sn = Math.sin(s.angle)
  if (s.round === 'octagon') {
    const a = Math.atan2(dz, dx) + s.angle
    const k = (Math.round(a / (Math.PI / 4)) * Math.PI) / 4
    return Math.hypot(dx, dz) * Math.cos(a - k) < (s.width * 0.5 + 0.2) * Math.cos(Math.PI / 8)
  }
  if (s.round) return Math.hypot(dx, dz) < s.width * 0.5 + 0.2
  return (
    Math.abs(dx * c - dz * sn) < s.width * 0.5 + 0.2 &&
    Math.abs(dx * sn + dz * c) < s.len * 0.5 + 0.2
  )
}

// Each field point owns its own hash. Camera motion never consumes p.rng or
// changes a surviving point's size, colour, rotation or species.
function hash(x: number, z: number, salt: number) {
  let h = Math.imul(x, 73856093) ^ Math.imul(z, 19349663) ^ Math.imul(salt, 83492791)
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d)
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}
function patchNoise(x: number, z: number, scale: number, salt: number) {
  const X = x / scale,
    Z = z / scale
  const u = Math.floor(X),
    v = Math.floor(Z)
  const a = smooth(0, 1, X - u),
    b = smooth(0, 1, Z - v)
  const low = hash(u, v, salt) * (1 - a) + hash(u + 1, v, salt) * a
  const high = hash(u, v + 1, salt) * (1 - a) + hash(u + 1, v + 1, salt) * a
  return low * (1 - b) + high * b
}
// Group tufts into loose metre-scale clumps so grass-soil edges read as
// dense and sparse patches rather than an even sprinkle of dots.
function clumpAt(x: number, z: number) {
  return smooth(0.36, 0.7, 0.62 * patchNoise(x, z, 4.6, 11) + 0.38 * patchNoise(x, z, 1.45, 12))
}
type Kind = 'grass' | 'dry' | 'litter'
type CoverPoint = {
  id: string
  kind: Kind
  x: number
  y: number
  z: number
  height: number
  width: number
  angle: number
  tint: number
}

type CachedCell = {
  x: number
  z: number
  clump: number
  roll: number
  point: CoverPoint | null | undefined
}
type CellCache = {
  ground: Ground
  sample: Field['sample']
  stamp: unknown[]
  cells: Map<number, CachedCell>
}
type RouteBand = {
  ax: number
  az: number
  ux: number
  uz: number
  len2: number
  limit: number
}
type Filter = {
  fast: boolean
  roads: Ground['segments']
  bridges: Ground['bridges']
  terraces: Ground['terraces']
  streams: Ground['streams']
  waters: Ground['ponds']
  approaches: Ground['approaches']
  routes: RouteBand[]
}
const cellCaches = new WeakMap<Field, CellCache>()

function groundStamp(ground: Ground) {
  const plan = ground.plan
  return [
    ground.segments,
    ground.segments.length,
    ground.streams,
    ground.streams.length,
    ground.ponds,
    ground.ponds.length,
    plan?.lakes,
    plan?.lakes?.length,
    plan?.routes,
    plan?.routes?.length,
    ground.approaches,
    ground.approaches.length,
    ground.bridges,
    ground.bridges.length,
    ground.terraces,
    ground.terraces.length,
    ground.hills,
    ground.hills.length,
    ground.obstacles,
    ground.obstacles.size,
    ground.extent,
    ground.wet,
    ground.inApproach,
    ground.onRoute,
    ground.height,
    ground.elevation,
  ]
}
function sameStamp(a: unknown[], b: unknown[]) {
  if (a.length !== b.length) return false
  for (let i = 0; i < a.length; i++) if (!Object.is(a[i], b[i])) return false
  return true
}
function cacheFor(ground: Ground, field: Field) {
  if (!(ground instanceof Ground)) return null
  const stamp = groundStamp(ground)
  let cache = cellCaches.get(field)
  if (
    !cache ||
    cache.ground !== ground ||
    cache.sample !== field.sample ||
    !sameStamp(cache.stamp, stamp)
  ) {
    cache = { ground, sample: field.sample, stamp, cells: new Map() }
    cellCaches.set(field, cache)
  }
  return cache
}
export function coverCacheSize(field: Field) {
  return cellCaches.get(field)?.cells.size ?? 0
}
function cachePut(cache: CellCache, key: number, cell: CachedCell) {
  if (cache.cells.size >= coverCacheLimit) {
    const oldest = cache.cells.keys().next().value
    if (oldest !== undefined) cache.cells.delete(oldest)
  }
  cache.cells.set(key, cell)
}

function makeFilter(ground: Ground, cx: number, cz: number): Filter {
  const radius = coverBudget.radius
  const roads = ground.segments.filter(
    (s) => (s.kind === 'road' || s.kind === 'avenue') && segDistance(s, cx, cz) < radius + s.w / 2,
  )
  const bridges = (ground.bridges ?? []).filter(
    (b) => Math.hypot(b.x - cx, b.z - cz) < radius + Math.max(b.width, b.len) + 1,
  )
  const terraces = (ground.terraces ?? []).filter(
    (s) => Math.hypot(s.x - cx, s.z - cz) < radius + Math.max(s.width, s.len) + 1,
  )
  const fast =
    ground instanceof Ground &&
    ground.wet === Ground.prototype.wet &&
    ground.inApproach === Ground.prototype.inApproach &&
    ground.onRoute === Ground.prototype.onRoute &&
    ground.height === Ground.prototype.height
  if (!fast)
    return {
      fast,
      roads,
      bridges,
      terraces,
      streams: [],
      waters: [],
      approaches: [],
      routes: [],
    }
  const streams = ground.streams.filter((s) => segDistance(s, cx, cz) < radius + s.w / 2 + 0.2 + 1)
  const waters: Ground['ponds'] = []
  for (const poly of [...(ground.ponds ?? []), ...(ground.plan?.lakes ?? [])]) {
    let minX = Infinity,
      maxX = -Infinity,
      minZ = Infinity,
      maxZ = -Infinity
    for (const [x, z] of poly) {
      if (x < minX) minX = x
      if (x > maxX) maxX = x
      if (z < minZ) minZ = z
      if (z > maxZ) maxZ = z
    }
    if (
      maxX >= cx - radius - 1 &&
      minX <= cx + radius + 1 &&
      maxZ >= cz - radius - 1 &&
      minZ <= cz + radius + 1
    )
      waters.push(poly)
  }
  const approaches = ground.approaches.filter(
    (s) => segDistance(s, cx, cz) < radius + s.w * 0.5 + 0.3 + 1,
  )
  const routes: RouteBand[] = []
  for (const route of ground.plan?.routes ?? []) {
    if (route.kind !== 'walk' && route.kind !== 'attendants') continue
    const ux = route.to[0] - route.from[0],
      uz = route.to[1] - route.from[1]
    const len2 = Math.max(0.001, ux * ux + uz * uz)
    const limit = 0.25 + (route.kind === 'walk' ? 1.51 : 0.61)
    const t = Math.max(
      0,
      Math.min(1, ((cx - route.from[0]) * ux + (cz - route.from[1]) * uz) / len2),
    )
    if (Math.hypot(cx - route.from[0] - t * ux, cz - route.from[1] - t * uz) < radius + limit + 0.5)
      routes.push({ ax: route.from[0], az: route.from[1], ux, uz, len2, limit })
  }
  return { fast, roads, bridges, terraces, streams, waters, approaches, routes }
}

function staticPoint(
  ground: Ground,
  field: Field,
  filter: Filter,
  ix: number,
  iz: number,
  x: number,
  z: number,
  clump: number,
): CoverPoint | null {
  const packed = field.sample(x, z)
  if (packed >= 0.82) return null
  const soil = groundCoverSoil(x, z, packed)
  const choice = hash(ix, iz, 4)
  const cluster = 0.25 + 1.35 * clump
  const grass = Math.min(1, 0.78 * (1 - soil) ** 2 * cluster)
  const dry = (0.04 + 0.17 * soil * (1 - soil * 0.45)) * (0.35 + 1.1 * clump)
  const litter = (0.03 + 0.14 * soil) * (0.35 + 1.1 * clump)
  const kind: Kind | undefined =
    choice < grass
      ? 'grass'
      : choice < grass + dry
        ? 'dry'
        : choice < grass + dry + litter
          ? 'litter'
          : undefined
  if (!kind) return null
  if (filter.roads.some((r) => segDistance(r, x, z) <= r.w / 2 - Math.min(1.5, r.w * 0.11)))
    return null
  if (
    filter.bridges.some((b) => onBridge(b, x, z)) ||
    filter.terraces.some((s) => onTerrace(s, x, z))
  )
    return null
  if (filter.fast) {
    const water =
      filter.streams.some((s) => segDistance(s, x, z) < s.w / 2 + 0.2) ||
      filter.waters.some((poly) => contains(poly, x, z))
    if (water && ground.wet(x, z, 0.2)) return null
    const approach = filter.approaches.some((s) => segDistance(s, x, z) < s.w * 0.5 + 0.3)
    if (approach && ground.inApproach(x, z, 0.3)) return null
    const route = filter.routes.some((r) => {
      const t = Math.max(0, Math.min(1, ((x - r.ax) * r.ux + (z - r.az) * r.uz) / r.len2))
      return Math.hypot(x - r.ax - t * r.ux, z - r.az - t * r.uz) < r.limit
    })
    if (route && ground.onRoute(x, z, 0.25)) return null
  } else if (ground.wet(x, z, 0.2) || ground.inApproach(x, z, 0.3) || ground.onRoute(x, z, 0.25))
    return null
  const elevation = ground.elevation(x, z)
  let walk: number | null
  if (filter.fast) {
    if (Math.abs(x) > ground.extent || Math.abs(z) > ground.extent) return null
    let y = elevation + 0.1
    for (const hill of ground.hills) y = Math.max(y, hill(x, z))
    let hit = false
    const cell = ground.obstacles.get(Math.floor(x / 16) + Math.floor(z / 16) * 1024)
    if (cell)
      for (const r of cell)
        if (
          r.floor < y + 1.85 &&
          Math.abs((x - r.x) * r.c - (z - r.z) * r.s) < r.w &&
          Math.abs((x - r.x) * r.s + (z - r.z) * r.c) < r.d
        ) {
          hit = true
          break
        }
    walk = hit ? ground.height(x, z) : y
  } else walk = ground.height(x, z)
  if (walk === null || Math.abs(walk - elevation - 0.1) >= 0.18) return null
  return {
    id: `${ix}:${iz}`,
    kind,
    x,
    z,
    // Base terrain plane; groundCover can add terrain micro-relief per instance.
    y: elevation + 0.065,
    height:
      0.04 +
      Math.min(1, hash(ix, iz, 5) * (0.78 + 0.3 * clump)) *
        (kind === 'grass' ? 0.18 : kind === 'dry' ? 0.11 : 0.025),
    width: 0.7 + hash(ix, iz, 6) * 0.6,
    angle: hash(ix, iz, 7) * Math.PI * 2,
    tint: Math.min(1, hash(ix, iz, 8) * 0.65 + clump * 0.45),
  }
}

export function coverPoints(ground: Ground, field: Field, cx: number, cz: number) {
  const radius = coverBudget.radius,
    spacing = 0.9
  const filter = makeFilter(ground, cx, cz)
  const cache = cacheFor(ground, field)
  const points: CoverPoint[] = []
  for (let iz = Math.floor((cz - radius) / spacing); iz <= Math.ceil((cz + radius) / spacing); iz++)
    for (
      let ix = Math.floor((cx - radius) / spacing);
      ix <= Math.ceil((cx + radius) / spacing);
      ix++
    ) {
      const key = ix * 1000003 + iz
      let cell = cache?.cells.get(key)
      let x: number, z: number, clump: number, roll: number
      if (cell) {
        x = cell.x
        z = cell.z
        clump = cell.clump
        roll = cell.roll
      } else {
        x = (ix + 0.15 + hash(ix, iz, 1) * 0.7) * spacing
        z = (iz + 0.15 + hash(ix, iz, 2) * 0.7) * spacing
        clump = clumpAt(x, z)
        roll = hash(ix, iz, 3)
      }
      const ceiling = 0.16 + 1.45 * clump
      if (roll > ceiling) continue
      const distance = Math.hypot(x - cx, z - cz)
      if (distance > radius) continue
      if (!cell && cache) {
        cell = { x, z, clump, roll, point: undefined }
        cachePut(cache, key, cell)
      }
      const density = (1 - 0.92 * smooth(12, 75, distance)) * ceiling
      if (roll > density) continue
      let point = cell?.point
      if (point === undefined) {
        point = staticPoint(ground, field, filter, ix, iz, x, z, clump)
        if (cell) cell.point = point
      }
      if (point) points.push({ ...point })
    }
  // Prefer the visible foreground if an unusually lush patch fills a budget.
  points.sort((a, b) => (a.x - cx) ** 2 + (a.z - cz) ** 2 - (b.x - cx) ** 2 - (b.z - cz) ** 2)
  const count = { grass: 0, dry: 0, litter: 0 }
  return points.filter((p) => count[p.kind]++ < coverBudget[p.kind])
}

function template(kind: Kind) {
  const positions: number[] = [],
    colors: number[] = [],
    indices: number[] = []
  const vertex = (x: number, y: number, z: number, shade: number) => {
    positions.push(x, y, z)
    colors.push(shade, shade, shade)
  }
  if (kind === 'litter') {
    for (let i = 0; i < 4; i++) {
      const a = i * 2.4,
        c = Math.cos(a),
        s = Math.sin(a)
      const n = positions.length / 3,
        length = i < 2 ? 0.045 : 0.09,
        width = i < 2 ? 0.016 : 0.004
      for (const [x, y, z] of [
        [-width, 0, -length],
        [width, 0.08, -length],
        [-width, 0.12, length],
        [width, 0, length],
      ])
        vertex(c * x + s * z + 0.033 * c, y, c * z - s * x + 0.033 * s, 0.7 + y * 2)
      indices.push(n, n + 1, n + 2, n + 1, n + 3, n + 2)
    }
  } else {
    const blades = kind === 'grass' ? 5 : 3
    for (let i = 0; i < blades; i++) {
      const a = i * 2.399,
        c = Math.cos(a),
        s = Math.sin(a)
      const h = i === 0 ? 1 : 0.58 + i * 0.075
      const root = i * 0.008,
        bend = 0.036 + i * 0.012,
        width = kind === 'grass' ? 0.006 : 0.004
      const n = positions.length / 3
      for (const [x, y, z] of [
        [-width, 0, root],
        [width, 0, root],
        [-width * 0.57, h * 0.58, root + bend * 0.35],
        [width * 0.57, h * 0.58, root + bend * 0.35],
        [0, h, root + bend],
      ])
        vertex(c * x + s * z, y, c * z - s * x, 0.44 + y * 0.56)
      indices.push(n, n + 1, n + 2, n + 1, n + 3, n + 2, n + 2, n + 3, n + 4)
    }
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

// coverPoints keeps base roots at elevation + .065. The terrain close mesh may
// carry its own micro-relief and edge fade, passed as surfaceOffset(x, z); it is
// added only to the instance matrix Y, leaving point data, budgets and hash
// sequences untouched. Omitting it is equivalent to a zero offset.
export function groundCover(
  p: Pen,
  g: CanvasRenderingContext2D,
  surfaceOffset?: (x: number, z: number) => number,
): void {
  if (p.city.id !== 'changan' || !g || typeof g.getImageData !== 'function') return
  const field = coverField(g)
  const material = new T.MeshStandardMaterial({
    roughness: 0.98,
    metalness: 0,
    vertexColors: true,
    side: T.DoubleSide,
  })
  material.name = '近地草叶与枯屑'
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `
      #include <begin_vertex>
      vec3 coverRoot=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz;
      float coverFade=1.-smoothstep(70.,90.,distance(coverRoot.xz,cameraPosition.xz));
      transformed*=coverFade;
    `,
    )
  }
  material.customProgramCacheKey = () => 'tang-ground-cover-2'
  const kinds: Kind[] = ['grass', 'dry', 'litter']
  const meshes = kinds.map((kind) => {
    const mesh = new T.InstancedMesh(template(kind), material, coverBudget[kind])
    mesh.name = `ground-cover-${kind}`
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.count = 0
    mesh.visible = false
    mesh.receiveShadow = true
    p.group.add(mesh)
    return mesh
  })
  const matrix = new T.Matrix4(),
    scale = new T.Vector3(),
    tint = new T.Color()
  const low = [new T.Color('#515735'), new T.Color('#81734f'), new T.Color('#716049')]
  const high = [new T.Color('#828254'), new T.Color('#aaa078'), new T.Color('#a2926c')]
  let lastX = Infinity,
    lastZ = Infinity
  p.extensions.push({
    update(camera) {
      const position = camera.position
      if (position.y - p.ground.elevation(position.x, position.z) > coverBudget.altitude) {
        for (const mesh of meshes) mesh.visible = false
        return
      }
      const x = Math.round(position.x / coverBudget.step) * coverBudget.step
      const z = Math.round(position.z / coverBudget.step) * coverBudget.step
      if (x !== lastX || z !== lastZ) {
        lastX = x
        lastZ = z
        for (const mesh of meshes) mesh.count = 0
        for (const point of coverPoints(p.ground, field, x, z)) {
          const index = kinds.indexOf(point.kind),
            mesh = meshes[index]
          matrix.makeRotationY(point.angle).scale(scale.set(point.width, point.height, point.width))
          const lift = surfaceOffset?.(point.x, point.z) ?? 0
          matrix.setPosition(point.x, point.y + lift, point.z)
          mesh.setMatrixAt(mesh.count, matrix)
          mesh.setColorAt(mesh.count++, tint.copy(low[index]).lerp(high[index], point.tint))
        }
        for (const mesh of meshes) {
          mesh.instanceMatrix.needsUpdate = true
          if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
          mesh.computeBoundingSphere()
        }
      }
      for (const mesh of meshes) mesh.visible = mesh.count > 0
    },
    dispose() {
      for (const mesh of meshes) mesh.geometry.dispose()
      material.dispose()
      // Pen.dispose traverses and disposes the InstancedMeshes exactly once.
    },
  })
}
