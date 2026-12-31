import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import * as T from 'three'
import { createServer } from 'vite'
import { load } from '../scripts/store.mjs'

const vite = await createServer({
  configFile: false,
  logLevel: 'error',
  appType: 'custom',
  optimizeDeps: { noDiscovery: true, include: [] },
  server: { middlewareMode: true, hmr: false, ws: false, watch: null },
})
after(() => vite.close())
const cover = existsSync(new URL('../src/scene/tang/groundCover.ts', import.meta.url))
  ? await vite.ssrLoadModule('/src/scene/tang/groundCover.ts')
  : {}
const { Pen, lightState } = await vite.ssrLoadModule('/src/scene/pen.ts')
const { Ground, segDistance } = await vite.ssrLoadModule('/src/scene/plan.ts')
const city = load().find((c) => c.id === 'changan')
const openGround = () => ({
  city: { seed: 42 },
  segments: [],
  elevation: (x, z) => x * 0.002 + z * 0.001,
  height(x, z) {
    return this.elevation(x, z) + 0.1
  },
  wet: () => false,
  inApproach: () => false,
  onRoute: () => false,
})
const field = (r) => ({ sample: () => r })

test('shared CPU and shader soil coverage uses metre-scale patches and strict bare soil', () => {
  assert.equal(typeof cover.groundCoverSoil, 'function')
  assert.match(cover.groundCoverGLSL, /float groundCoverSoil\(vec2/)
  assert.match(cover.groundCoverGLSL, /float gcHash\(vec2/)
  assert.match(cover.groundCoverGLSL, /float gcNoise\(vec2/)
  assert.doesNotMatch(cover.groundCoverGLSL, /\b(float|vec2|vec3)\s+(hash|noise)\b/)
  assert.match(
    cover.groundCoverGLSL,
    /smoothstep\(\.42,\.72,packed\+\.12\*\(gcNoise\(p\/6\.\)-\.5\)\+\.05\*\(gcNoise\(p\/1\.7\)-\.5\)\)/,
  )
  const ratios = []
  for (let x = -30; x < 30; x += 0.75) {
    assert.equal(cover.groundCoverSoil(x, x * 0.7, 0.1), 0)
    assert.equal(cover.groundCoverSoil(x, x * 0.7, 0.82), 1)
    assert.equal(cover.groundCoverSoil(x, x * 0.7, 0.99), 1)
    ratios.push(cover.groundCoverSoil(x, x * 0.7, 0.56))
  }
  assert.ok(Math.max(...ratios) - Math.min(...ratios) > 0.2)
  assert.ok(ratios.every((v) => v >= 0 && v <= 1))
  let sum = 0,
    squares = 0,
    count = 0
  for (let x = -350; x <= 350; x += 2.5)
    for (let z = -350; z <= 350; z += 2.5) {
      const v = cover.groundCoverSoil(x, z, 0.56)
      sum += v
      squares += v * v
      count++
    }
  const mean = sum / count
  assert.ok(Math.sqrt(squares / count - mean * mean) > 0.08, 'metre-scale patches stay visible')
  const tiles = []
  for (let tx = -350; tx < 350; tx += 70)
    for (let tz = -350; tz < 350; tz += 70) {
      let total = 0,
        n = 0
      for (let x = tx; x < tx + 70; x += 2.5)
        for (let z = tz; z < tz + 70; z += 2.5) {
          total += cover.groundCoverSoil(x, z, 0.56)
          n++
        }
      tiles.push(total / n)
    }
  const tileMean = tiles.reduce((a, b) => a + b, 0) / tiles.length
  assert.ok(
    tiles.every((v) => Math.abs(v - tileMean) < 0.12),
    'no 70-200m cloud blotches at constant packed soil',
  )
})

test('cover distribution is deterministic, local and independent of the city random stream', () => {
  assert.equal(typeof cover.coverPoints, 'function')
  const ground = openGround()
  const first = cover.coverPoints(ground, field(0.12), 0, 0)
  assert.ok(first.length > 1200, `near-ground structure count: ${first.length}`)
  assert.deepEqual(first, cover.coverPoints(ground, field(0.12), 0, 0))
  const shifted = new Map(cover.coverPoints(ground, field(0.12), 8, 0).map((p) => [p.id, p]))
  const common = first.filter((p) => shifted.has(p.id))
  assert.ok(common.length > first.length * 0.6)
  for (const p of common) assert.deepEqual(p, shifted.get(p.id), 'moving never reshuffles a tuft')
  assert.ok(first.some((p) => p.height <= 0.045))
  assert.ok(first.some((p) => p.height >= 0.215))
  for (const p of first) {
    assert.ok(Math.hypot(p.x, p.z) <= cover.coverBudget.radius)
    assert.ok(p.height >= 0.04 && p.height <= 0.22)
    assert.ok(p.width >= 0.7 && p.width <= 1.3)
    assert.ok(p.angle >= 0 && p.angle <= Math.PI * 2)
    assert.ok(p.tint >= 0 && p.tint <= 1)
    assert.ok(['grass', 'dry', 'litter'].includes(p.kind))
    assert.equal(p.y, ground.elevation(p.x, p.z) + 0.065)
  }
})

test('soil cover controls tufts and keeps compacted road centres empty', () => {
  assert.equal(typeof cover.coverPoints, 'function')
  const ground = openGround()
  const lush = cover.coverPoints(ground, field(0.05), 0, 0)
  const loose = cover.coverPoints(ground, field(0.68), 0, 0)
  const packed = cover.coverPoints(ground, field(0.99), 0, 0)
  assert.ok(
    lush.filter((p) => p.kind === 'grass').length >
      loose.filter((p) => p.kind === 'grass').length * 4,
  )
  assert.ok(loose.some((p) => p.kind === 'dry') && loose.some((p) => p.kind === 'litter'))
  const edge = cover.coverPoints(ground, field(0.56), 0, 0).filter((p) => p.kind === 'grass')
  const tiles = new Map()
  for (const p of edge) {
    if (Math.abs(p.x) > 40 || Math.abs(p.z) > 40) continue
    const key = Math.floor((p.x + 40) / 4) + ':' + Math.floor((p.z + 40) / 4)
    tiles.set(key, (tiles.get(key) || 0) + 1)
  }
  const densities = []
  for (let x = 0; x < 20; x++)
    for (let z = 0; z < 20; z++) densities.push(tiles.get(x + ':' + z) || 0)
  const mean = densities.reduce((a, b) => a + b, 0) / densities.length
  const spread = Math.sqrt(densities.reduce((a, b) => a + (b - mean) ** 2, 0) / densities.length)
  assert.ok(spread / mean > 0.75, 'grass-soil edge forms dense and sparse clumps')
  assert.ok(
    densities.some((n) => n === 0) && densities.some((n) => n >= 8),
    'clumps leave gaps and dense patches',
  )
  assert.equal(cover.coverPoints(ground, field(0.82), 0, 0).length, 0)
  assert.equal(packed.length, 0)
  ground.segments.push({
    a: [0, -200],
    b: [0, 200],
    dx: 0,
    dz: 400,
    length: 400,
    w: 20,
    kind: 'road',
  })
  const diagonal = {
    a: [-160, -160],
    b: [160, 160],
    dx: 320,
    dz: 320,
    length: Math.hypot(320, 320),
    w: 32,
    kind: 'avenue',
  }
  ground.segments.push(diagonal)
  const road = cover.coverPoints(ground, field(0.05), 0, 0)
  assert.ok(road.length > 100)
  assert.ok(
    road.every((p) => Math.abs(p.x) > 8.5),
    'road centres stay clear even with an under-resolved atlas',
  )
  assert.ok(
    road.every(
      (p) => segDistance(diagonal, p.x, p.z) >= diagonal.w / 2 - Math.min(2, diagonal.w * 0.11),
    ),
    'avenue compacted centre stays clear in every direction',
  )
})

function inBridge(b, x, z) {
  const dx = x - b.x,
    dz = z - b.z,
    c = Math.cos(b.angle),
    s = Math.sin(b.angle)
  return Math.abs(dx * c - dz * s) < b.width / 2 && Math.abs((dx * s + dz * c) / b.len) <= 0.5
}
function inTerrace(s, x, z) {
  const dx = x - s.x,
    dz = z - s.z,
    c = Math.cos(s.angle),
    sn = Math.sin(s.angle)
  if (s.round === 'octagon') {
    const a = Math.atan2(dz, dx) + s.angle
    const k = (Math.round(a / (Math.PI / 4)) * Math.PI) / 4
    return Math.hypot(dx, dz) * Math.cos(a - k) < s.width * 0.5 * Math.cos(Math.PI / 8)
  }
  if (s.round) return Math.hypot(dx, dz) < s.width * 0.5
  return Math.abs(dx * c - dz * sn) < s.width * 0.5 && Math.abs(dx * sn + dz * c) < s.len * 0.5
}

test('cover never occupies water, obstacles, bridges, terraces or walking routes', () => {
  assert.equal(typeof cover.coverPoints, 'function')
  for (const change of [
    { wet: () => true },
    { height: () => null },
    { height: () => 4 },
    { inApproach: () => true },
    { onRoute: () => true },
  ])
    assert.deepEqual(cover.coverPoints(Object.assign(openGround(), change), field(0.1), 0, 0), [])
  const structured = Object.assign(openGround(), {
    bridges: [{ x: 18, z: 0, angle: 0, width: 12, len: 10, high: () => 0.243 }],
    terraces: [
      { x: -18, z: 0, angle: 0, width: 10, len: 10, top: 0.2, round: false },
      { x: 0, z: 22, angle: 0, width: 8, len: 8, top: 0.2, round: true },
      { x: 0, z: -22, angle: Math.PI / 8, width: 8, len: 8, top: 0.2, round: 'octagon' },
    ],
  })
  structured.height = function (x, z) {
    const b = this.bridges[0]
    if (inBridge(b, x, z)) return b.high()
    const slab = this.terraces.find((s) => inTerrace(s, x, z))
    if (slab) return slab.top
    return this.elevation(x, z) + 0.1
  }
  const structuredPoints = cover.coverPoints(structured, field(0.05), 0, 0)
  assert.ok(structuredPoints.length > 1000)
  assert.ok(structuredPoints.every((p) => !inBridge(structured.bridges[0], p.x, p.z)))
  assert.ok(
    structuredPoints.every((p) => structured.terraces.every((s) => !inTerrace(s, p.x, p.z))),
  )
  const ground = new Ground(city)
  const snapshot = [ground.obstacles.size, ground.terraces.length, ground.bridges.length]
  for (const p of cover.coverPoints(ground, field(0.1), 50, 700)) {
    assert.equal(ground.wet(p.x, p.z, 0.2), false)
    assert.notEqual(ground.height(p.x, p.z), null)
    assert.ok(Math.abs(ground.height(p.x, p.z) - ground.elevation(p.x, p.z) - 0.1) < 0.18)
  }
  assert.deepEqual([ground.obstacles.size, ground.terraces.length, ground.bridges.length], snapshot)
})

test('atlas retains only red at useful road resolution and reads canvas once', () => {
  assert.equal(typeof cover.coverField, 'function')
  let reads = 0
  const data = new Uint8ClampedArray(3072 * 3072 * 4)
  for (let i = 0; i < 3072 * 3072; i++) {
    data[i * 4] = i % 3072 < 1536 ? 25 : 250
    data[i * 4 + 1] = 255
    data[i * 4 + 2] = 255
  }
  const mask = cover.coverField({
    canvas: { width: 3072, height: 3072 },
    getImageData() {
      reads++
      return { data }
    },
  })
  assert.equal(reads, 1)
  assert.ok(mask.size >= 1024 && mask.size <= 1536)
  assert.ok(mask.red instanceof Uint8Array)
  assert.equal(mask.red.byteLength, mask.size ** 2)
  assert.ok(mask.red.byteLength <= 1536 ** 2)
  assert.ok(mask.red.byteLength <= 3 * 1024 * 1024)
  assert.equal('image' in mask, false, 'full RGBA readback is discarded')
  assert.equal(mask.sample(-4000, 0), 25 / 255, 'shade and rut direction must not become bare soil')
  assert.equal(mask.sample(4000, 0), 250 / 255)
  assert.equal(mask.sample(6001, 0), 1, 'outside atlas is not planted')
  data.fill(0)
  assert.equal(mask.sample(4000, 0), 250 / 255, 'discard full-resolution readback after compaction')
})

function fakeCanvas() {
  return {
    canvas: { width: 96, height: 96 },
    getImageData: () => ({ data: new Uint8ClampedArray(96 * 96 * 4) }),
  }
}

test('three fixed opaque batches stay below 150k triangles without per-frame geometry work', () => {
  assert.equal(typeof cover.groundCover, 'function')
  const p = new Pen(city, lightState())
  const obstacles = p.ground.obstacles.size
  let randomCalls = 0
  p.rng = () => {
    randomCalls++
    return 0.5
  }
  try {
    cover.groundCover(p, fakeCanvas())
    const meshes = p.group.children.filter((m) => m.isInstancedMesh)
    assert.equal(meshes.length, 3)
    assert.equal(p.extensions.length, 1)
    const templates = meshes.map((m) => m.geometry)
    const buffers = meshes.map((m) => m.instanceMatrix)
    const arrays = meshes.map((m) => [m.geometry.attributes.position.array, m.geometry.index.array])
    const capacity = meshes.reduce(
      (sum, m) => sum + (m.geometry.index.count / 3) * m.instanceMatrix.count,
      0,
    )
    assert.ok(capacity < 150000, `triangle capacity: ${capacity}`)
    assert.ok(capacity > 100000, `triangle capacity: ${capacity}`)
    assert.ok(
      meshes.every(
        (m) => !m.material.transparent && !m.material.map && m.geometry.attributes.color,
      ),
    )
    for (const mesh of meshes) {
      mesh.geometry.computeBoundingBox()
      const box = mesh.geometry.boundingBox
      assert.ok(mesh.geometry.index.count / 3 <= 15)
      assert.ok(box.max.y <= 1.01, 'template height is a unit scale, not a metre-sized card')
      assert.ok(Math.max(-box.min.x, box.max.x, -box.min.z, box.max.z) <= 0.13)
    }
    const camera = new T.PerspectiveCamera()
    camera.position.set(900, p.ground.elevation(900, 5500) + 2, 5500)
    p.showNearby(camera)
    assert.ok(meshes.some((m) => m.visible && m.count > 0))
    let visibleTriangles = 0
    const matrix = new T.Matrix4(),
      position = new T.Vector3(),
      quaternion = new T.Quaternion(),
      scale = new T.Vector3()
    for (const mesh of meshes) {
      visibleTriangles += (mesh.count * mesh.geometry.index.count) / 3
      assert.ok(mesh.count <= mesh.instanceMatrix.count)
      assert.ok(mesh.instanceColor, 'per-instance tint is present')
      for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, matrix)
        matrix.decompose(position, quaternion, scale)
        assert.ok(scale.y >= 0.039 && scale.y <= 0.221, 'tufts stay 4-22cm tall')
        assert.ok(scale.x >= 0.69 && scale.x <= 1.31)
      }
    }
    assert.ok(
      visibleTriangles > 0 && visibleTriangles < 150000,
      `visible triangles: ${visibleTriangles}`,
    )
    const versions = meshes.map((m) => m.instanceMatrix.version)
    p.showNearby(camera)
    assert.deepEqual(
      meshes.map((m) => m.instanceMatrix.version),
      versions,
    )
    camera.position.y += 120
    p.showNearby(camera)
    assert.ok(meshes.every((m) => !m.visible))
    camera.position.x += 20
    camera.position.y = p.ground.elevation(camera.position.x, camera.position.z) + 2
    p.showNearby(camera)
    assert.deepEqual(
      meshes.map((m) => m.geometry),
      templates,
    )
    assert.deepEqual(
      meshes.map((m) => m.instanceMatrix),
      buffers,
    )
    assert.deepEqual(
      meshes.map((m) => [m.geometry.attributes.position.array, m.geometry.index.array]),
      arrays,
    )
    assert.equal(randomCalls, 0)
    assert.equal(p.ground.obstacles.size, obstacles, 'visual tufts add no collision')
  } finally {
    p.dispose()
  }
})

function sampleInstances(p) {
  const meshes = p.group.children.filter((m) => m.isInstancedMesh)
  const camera = new T.PerspectiveCamera()
  camera.position.set(900, p.ground.elevation(900, 5500) + 2, 5500)
  p.showNearby(camera)
  return meshes.map((mesh) => {
    const rows = []
    const matrix = new T.Matrix4(),
      position = new T.Vector3(),
      quaternion = new T.Quaternion(),
      scale = new T.Vector3()
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, matrix)
      matrix.decompose(position, quaternion, scale)
      rows.push({
        x: position.x,
        y: position.y,
        z: position.z,
        q: quaternion.toArray(),
        s: scale.toArray(),
      })
    }
    return { name: mesh.name, count: mesh.count, rows }
  })
}

test('optional surface offset only lifts instance roots in Y', () => {
  assert.equal(typeof cover.groundCover, 'function')
  const base = new Pen(city, lightState())
  const zero = new Pen(city, lightState())
  const lifted = new Pen(city, lightState())
  const varied = new Pen(city, lightState())
  const shape = (x, z) => 0.01 * Math.sin(x * 0.07) + 0.01 * Math.cos(z * 0.05)
  try {
    cover.groundCover(base, fakeCanvas())
    cover.groundCover(zero, fakeCanvas(), () => 0)
    cover.groundCover(lifted, fakeCanvas(), () => 0.02)
    cover.groundCover(varied, fakeCanvas(), shape)
    const a = sampleInstances(base)
    const z = sampleInstances(zero)
    const b = sampleInstances(lifted)
    const c = sampleInstances(varied)
    assert.equal(a.length, 3)
    assert.deepEqual(z, a, 'two-argument call matches an explicit zero offset')
    for (let k = 0; k < 3; k++) {
      assert.equal(b[k].count, a[k].count)
      assert.equal(c[k].count, a[k].count)
      for (let i = 0; i < a[k].count; i++) {
        const p0 = a[k].rows[i],
          p1 = b[k].rows[i],
          p2 = c[k].rows[i]
        assert.ok(Math.abs(p1.x - p0.x) < 1e-5 && Math.abs(p1.z - p0.z) < 1e-5)
        assert.deepEqual(p1.q, p0.q)
        assert.deepEqual(p1.s, p0.s)
        assert.ok(Math.abs(p1.y - p0.y - 0.02) < 1e-5, 'constant offset shifts root Y by .02')
        assert.ok(Math.abs(p2.x - p0.x) < 1e-5 && Math.abs(p2.z - p0.z) < 1e-5)
        assert.ok(
          Math.abs(p2.y - p0.y - shape(p0.x, p0.z)) < 1e-5,
          'offset is sampled at each point',
        )
        assert.ok(Math.abs(p0.y - (base.ground.elevation(p0.x, p0.z) + 0.065)) < 2e-4)
      }
    }
  } finally {
    base.dispose()
    zero.dispose()
    lifted.dispose()
    varied.dispose()
  }
})

test('bucket moves reuse a bounded cell cache and cut expensive ground queries', () => {
  assert.equal(typeof cover.coverPoints, 'function')
  const ground = new Ground(city)
  ground.plan.routes.push({ kind: 'walk', from: [850, 5500], to: [950, 5500] })
  ground.approaches.push({
    a: [900, 5440],
    b: [900, 5560],
    dx: 0,
    dz: 120,
    length: 120,
    w: 9,
    kind: 'road',
  })
  ground.ponds.push([
    [880, 5485],
    [920, 5485],
    [920, 5515],
    [880, 5515],
  ])
  ground.collision(920, 5520, 30, 30, 0)
  ground.bridges.push({ x: 880, z: 5530, angle: 0, width: 8, len: 8, high: () => 0.2 })
  const counts = { wet: 0, inApproach: 0, onRoute: 0, height: 0 }
  const original = {
    wet: Ground.prototype.wet,
    inApproach: Ground.prototype.inApproach,
    onRoute: Ground.prototype.onRoute,
    height: Ground.prototype.height,
  }
  for (const key of Object.keys(original))
    Ground.prototype[key] = function (...args) {
      counts[key]++
      return original[key].apply(this, args)
    }
  const reset = () => {
    for (const key in counts) counts[key] = 0
  }
  const expensive = () => counts.wet + counts.inApproach + counts.onRoute + counts.height
  try {
    const field = { sample: () => 0.05 }
    reset()
    const cold = cover.coverPoints(ground, field, 900, 5500)
    const coldQueries = expensive()
    assert.ok(cold.length > 1000)
    assert.ok(coldQueries > 1000, `cold queries: ${coldQueries}`)
    for (const p of cold) {
      assert.ok(!(p.x > 880 && p.x < 920 && p.z > 5485 && p.z < 5515), 'water exclusion')
      assert.ok(!(p.z > 5440 && p.z < 5560 && Math.abs(p.x - 900) < 4.7), 'approach exclusion')
      assert.ok(!(p.x > 850 && p.x < 950 && Math.abs(p.z - 5500) < 1.7), 'route exclusion')
      assert.ok(!(Math.abs(p.x - 880) < 4 && Math.abs(p.z - 5530) < 4), 'bridge exclusion')
      assert.ok(!(Math.abs(p.x - 920) < 15 && Math.abs(p.z - 5520) < 15), 'obstacle exclusion')
    }
    reset()
    const moved = cover.coverPoints(ground, field, 908, 5500)
    const movedQueries = expensive()
    assert.ok(moved.length > 1000)
    assert.ok(
      movedQueries * 5 < coldQueries,
      `bucket move queries ${movedQueries} vs cold ${coldQueries}`,
    )
    const fresh = cover.coverPoints(ground, { sample: () => 0.05 }, 908, 5500)
    assert.deepEqual(moved, fresh, 'cache never changes placement')
    assert.ok(cover.coverCacheSize(field) > 0)
    assert.ok(cover.coverCacheSize(field) <= cover.coverCacheLimit)
    const walk = { sample: () => 0.05 }
    for (let i = 0; i < 16; i++) cover.coverPoints(ground, walk, 900 + i * 8, 5500)
    assert.ok(cover.coverCacheSize(walk) <= cover.coverCacheLimit, 'cache stays bounded')
    ground.bridges.push({ x: 900, z: 5500, angle: 0, width: 400, len: 400, high: () => 0.2 })
    assert.equal(
      cover.coverPoints(ground, walk, 900, 5500).length,
      0,
      'ground mutation invalidates cached cells',
    )
  } finally {
    for (const key of Object.keys(original)) Ground.prototype[key] = original[key]
  }
})

test('cover resources are disposed exactly once and other cities are untouched', () => {
  assert.equal(typeof cover.groundCover, 'function')
  const p = new Pen(city, lightState())
  cover.groundCover(p, fakeCanvas())
  const meshes = p.group.children.filter((m) => m.isInstancedMesh)
  const resources = new Set(meshes.flatMap((m) => [m, m.geometry, m.material]))
  const counts = new Map([...resources].map((r) => [r, 0]))
  for (const r of resources) r.addEventListener('dispose', () => counts.set(r, counts.get(r) + 1))
  p.dispose()
  assert.ok([...counts.values()].every((count) => count === 1))
  assert.equal(p.extensions.length, 0)
  assert.equal(p.group.children.length, 0)
  const other = new Pen(
    load().find((c) => c.id === 'beijing'),
    lightState(),
  )
  try {
    cover.groundCover(other, {
      getImageData() {
        throw new Error('other city atlas was read')
      },
    })
    assert.equal(other.extensions.length, 0)
    assert.equal(other.group.children.length, 0)
  } finally {
    other.dispose()
  }
  const noAtlas = new Pen(city, lightState())
  try {
    cover.groundCover(noAtlas, undefined)
    assert.equal(noAtlas.extensions.length, 0)
    assert.equal(noAtlas.group.children.length, 0)
  } finally {
    noAtlas.dispose()
  }
})
