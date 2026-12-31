import { after, test } from 'node:test'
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
const capital = await vite.ssrLoadModule('/src/scene/tang/capital.ts')
const gutters = await vite.ssrLoadModule('/src/scene/tang/gutters.ts')
const { Ground, segDistance } = await vite.ssrLoadModule('/src/scene/plan.ts')
const { Pen, lightState } = await vite.ssrLoadModule('/src/scene/pen.ts')
const { Districts } = await vite.ssrLoadModule('/src/scene/tang/districts.ts')
const city = load().find((c) => c.id === 'changan')

test('ordinary wards have joined varied parcels, service lanes and materially greater roof coverage', (t) => {
  const p = new Pen(city, lightState())
  const district = new Districts(p)
  const items = [],
    lanes = []
  const place = district.place.bind(district)
  district.place = (kind, x, z, w, h, d, angle = 0, shade) => {
    items.push({ kind, x, z, w, h, d, angle })
    place(kind, x, z, w, h, d, angle, shade)
  }
  district.lane = (x, z, w, d) => lanes.push({ x, z, w, d })
  const zone = { kind: 'ward', rect: [500, 1750, 400, 390] }
  try {
    p.random(713, () => capital.residential(district, zone))
    const roofs = items.filter((i) => ['home', 'cottage', 'residence', 'workshop'].includes(i.kind))
    const coverage = roofs.reduce((a, i) => a + i.w * i.d, 0) / (400 * 390)
    assert.ok(coverage > 0.32 && coverage < 0.62, `roof coverage ${coverage}`)
    const gates = items.filter((i) => i.kind === 'portal' && i.w < 8)
    t.diagnostic(
      `roof footprint ${(coverage * 100).toFixed(1)}%, domestic gates ${gates.length}, explicit lanes ${lanes.length}`,
    )
    assert.ok(gates.length >= 100 && gates.length < 220, `courtyards ${gates.length}`)
    assert.ok(lanes.length > 14, 'parcel rows have explicit connected service lanes')
    // Neither the central two-gate street nor the service-lane axes may be blocked.
    for (let x = 510; x < 890; x += 2) assert.notEqual(p.ground.height(x, 1945), null)
    for (const lane of lanes.filter((l) => l.w > l.d))
      for (let x = lane.x + 3; x < lane.x + lane.w - 3; x += 3)
        assert.notEqual(
          p.ground.height(x, lane.z + lane.d / 2),
          null,
          `lane blocked ${x},${lane.z}`,
        )
    for (const gate of gates)
      for (let dz = -3; dz <= 3; dz += 0.5)
        assert.notEqual(
          p.ground.height(gate.x, gate.z + dz),
          null,
          'domestic gate riding clearance',
        )
    const sides = items.filter((i) => i.kind === 'garden' && i.angle === Math.PI / 2)
    assert.ok(
      sides.some((a, index) =>
        sides.some(
          (b, j) => index !== j && Math.abs(a.x - b.x) < 0.01 && Math.abs(a.z - b.z) < 0.01,
        ),
      ),
      'neighbouring parcels share a continuous side boundary',
    )
  } finally {
    p.dispose()
  }
})

test('ordinary road edges are continuous, local-seeded and clear of crossings, gates and approaches', () => {
  assert.equal(typeof gutters.streetEdgePlan, 'function')
  const ground = new Ground(city)
  const plan = gutters.streetEdgePlan(ground)
  assert.deepEqual(plan, gutters.streetEdgePlan(ground))
  assert.ok(plan.length > 1000 && plan.length < 30000, `edge budget ${plan.length}`)
  const roads = ground.segments.filter((s) => ['road', 'avenue'].includes(s.kind))
  const focus = plan.filter(
    (i) =>
      ground.segments[i.segment].w === 62 &&
      ground.segments[i.segment].a[0] === 2540 &&
      i.z > 3830 &&
      i.z < 4290,
  )
  assert.ok(focus.length > 45, 'the rejected 62m street needs visible bilateral edge structure')
  assert.ok(
    focus.filter((i) => i.tree).length > 15,
    'shade planting must be visible at street-high scale',
  )
  for (const i of plan) {
    const road = ground.segments[i.segment]
    assert.notEqual(road.w, 127, 'do not overlay the surveyed Zhuque trench')
    assert.ok(segDistance(road, i.x, i.z) > road.w / 2)
    assert.ok(!ground.inApproach(i.x, i.z, 8))
    assert.ok(!ground.wet(i.x, i.z, 3))
    assert.ok(roads.every((r) => r === road || segDistance(r, i.x, i.z) > r.w / 2 + 9))
  }
  // West/east ward gates in the camera ward open directly across the shoulder.
  for (const i of focus) assert.ok(Math.abs(i.z - 4070) > 12)
  const extended = new Ground({
    ...city,
    plan: {
      ...city.plan,
      ways: [
        ...city.plan.ways,
        {
          kind: 'road',
          width: 46,
          points: [
            [-6000, -6000],
            [-6000, -5500],
          ],
        },
      ],
    },
  })
  assert.deepEqual(
    gutters.streetEdgePlan(extended).filter((i) => i.segment < ground.segments.length),
    plan,
  )
})
