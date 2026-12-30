import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { load } from '../scripts/store.mjs'

// Run the actual procedural geometry code in Node. No GPU or DOM is required for floor tests.
const vite = await createServer({
  configFile: false,
  logLevel: 'error',
  appType: 'custom',
  optimizeDeps: { noDiscovery: true, include: [] },
  server: { middlewareMode: true, hmr: false, watch: null },
})
after(() => vite.close())
const { Pen, lightState } = await vite.ssrLoadModule('/src/scene/pen.ts')
const { buildCity } = await vite.ssrLoadModule('/src/scene/city.ts')
const { track } = await vite.ssrLoadModule('/src/scene/activity.ts')
const cities = load()

function walk(g, x, start, end) {
  let floor = g.height(x, start)
  assert.notEqual(floor, null, `Blocked at ` + x + ',' + start)
  const n = Math.ceil(Math.abs(end - start) * 3)
  for (let i = 1; i <= n; i++) {
    const z = start + ((end - start) * i) / n
    assert.ok(
      g.canStep(x, z, floor),
      `Blocked at ` + x + ',' + z.toFixed(2) + ' from ' + floor + ' to ' + g.height(x, z),
    )
    floor = g.height(x, z)
  }
  return floor
}
function visit(id, run) {
  const c = cities.find((row) => row.id === id)
  const pen = new Pen(c, lightState())
  try {
    buildCity(pen)
    assert.notEqual(
      pen.ground.height(...c.walk.slice(0, 2)),
      null,
      'City walk starts on an obstacle',
    )
    assert.ok(pen.stats.houses > 0)
    assert.ok(pen.stats.trees > 0)
    run(pen.ground)
  } finally {
    pen.dispose()
  }
}
test('Chang’an: through the central gates and over five canal bridges', () =>
  visit('changan', (g) => {
    for (const x of [-34, -17, 0, 17, 34]) walk(g, x, 82, 48)
    walk(g, 0, 392, -48)
    assert.ok(walk(g, 132, -168, -308) > 8)
    assert.equal(g.height(132, -323), null)
    assert.ok(!g.canStep(117, -302, 0.1), 'cannot scale a terrace wall')
  }))
test('Bianjing: pedestrians stay above water crossing the two bridges', () =>
  visit('bianjing', (g) => {
    walk(g, 370, 169, 70)
    assert.ok(g.height(370, 120) > 8)
    assert.equal(g.height(392, 120), null)
    walk(g, 0, 385, -193)
  }))
test('Linan: Su causeway and imperial street remain connected', () =>
  visit('linan', (g) => {
    walk(g, -279, 145, -192)
    walk(g, 156, 231, -165)
  }))
test('Beijing: walk from Yongding Gate through both bridge groups to the hall terrace', () =>
  visit('beijing', (g) => {
    assert.ok(walk(g, 0, 424, -94) > 6.9)
    assert.equal(g.height(0, -109), null)
    assert.ok(walk(g, 172, 344, 318) > 5.9)
  }))

for (const c of cities)
  if (c.plan?.routes?.length) {
    test(c.name + '的行人路线与航线', () => {
      const p = new Pen(c, lightState())
      try {
        buildCity(p)
        const g = p.ground
        for (const [i, r] of c.plan.routes.entries()) {
          let last = null
          const isBoat = r.kind === 'skiff' || r.kind === 'sail'
          const n = Math.max(
            120,
            Math.ceil(Math.hypot(r.from[0] - r.to[0], r.from[1] - r.to[1]) * 6),
          )
          for (let j = 0; j <= n; j++) {
            const { x, z, yaw } = track(r, j / n)
            const message =
              c.name + ' plan.routes[' + i + '] 经过 [' + x.toFixed(1) + ', ' + z.toFixed(1) + ']'
            if (isBoat) {
              for (const u of [-7, -3, 0, 3, 7])
                for (const d of [-1.6, 1.6]) {
                  assert.ok(
                    g.wet(
                      x + Math.sin(yaw) * u + Math.cos(yaw) * d,
                      z + Math.cos(yaw) * u - Math.sin(yaw) * d,
                    ),
                    message + '，船体与岸线相交',
                  )
                }
            } else {
              const y = g.height(x, z)
              assert.notEqual(y, null, message + '，行人与建筑或水体相交')
              if (last !== null) assert.ok(g.canStep(x, z, last), message + '，路面高差过大')
              last = y
            }
          }
        }
      } finally {
        p.dispose()
      }
    })
  }
