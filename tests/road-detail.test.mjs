import { test, after } from 'node:test'
import assert from 'node:assert/strict'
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
const { Ground, segDistance } = await vite.ssrLoadModule('/src/scene/plan.ts')
const gutters = await vite.ssrLoadModule('/src/scene/tang/gutters.ts')
const terrain = await vite.ssrLoadModule('/src/scene/tang/terrain.ts')

test('道路的夯实路心与松土路肩保持数据中的宽度和方向', () => {
  assert.equal(typeof terrain.roadBands, 'function')
  for (const [a, b, width] of [
    [[0, 0], [0, 1000], 127],
    [[0, 0], [300, 0], 16],
    [[-50, 80], [150, 240], 8],
  ]) {
    const bands = terrain.roadBands({ a, b, w: width, kind: 'road' })
    assert.deepEqual(
      bands.map((s) => s.width),
      [width + 4, width, width - Math.min(18, width * 0.24)],
    )
    assert.ok(bands.every((s) => s.a === a && s.b === b))
    assert.ok(bands[2].packed > bands[1].packed)
    assert.equal(bands[2].direction, a[0] === b[0] ? 125 : 255)
  }
  assert.deepEqual(terrain.roadBands({ a: [0, 0], b: [50, 0], w: 5, kind: 'wall' }), [])
})

test('路肩碎石按道路独立生成，避开路口、水面和地标入口', () => {
  assert.equal(typeof gutters.roadMargins, 'function')
  const city = load().find((c) => c.id === 'changan')
  const ground = new Ground(city)
  const before = JSON.stringify(ground.plan)
  const first = gutters.roadMargins(ground)
  assert.ok(first.length > 200 && first.length < 18000, `margin instances: ${first.length}`)
  assert.deepEqual(first, gutters.roadMargins(ground))
  assert.equal(JSON.stringify(ground.plan), before)
  const roads = ground.segments.filter((s) => ['road', 'avenue'].includes(s.kind))
  for (const m of first) {
    const road = ground.segments[m.segment]
    const d = segDistance(road, m.x, m.z)
    assert.ok(d >= road.w / 2 - 0.8 && d <= road.w / 2 + 1.6)
    assert.ok(!ground.wet(m.x, m.z, 1))
    assert.ok(!ground.inApproach(m.x, m.z, 2))
    assert.ok(roads.every((r) => r === road || segDistance(r, m.x, m.z) > r.w / 2 + 3))
    assert.ok(m.scale >= 0.55 && m.scale <= 1.1)
  }
})
