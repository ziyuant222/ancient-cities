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
    run(pen.ground, pen)
  } finally {
    pen.dispose()
  }
}
test('Chang’an: through the central gates and over five canal bridges', () =>
  visit('changan', (g) => {
    for (const x of [-34, -17, 0, 17, 34]) walk(g, x, 82, 48)
    walk(g, 0, 392, -48)
    for (const x of [98, 166]) {
      assert.ok(walk(g, x, -222, -308) > 10)
      assert.ok(walk(g, x, -308, -222) < 0.2)
    }
    const south = walk(g, 132, -168, -300)
    assert.ok(south < 0.2)
    assert.ok(!g.canStep(132, -301, south), 'No central approach on the south face')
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
    assert.ok(walk(g, -153, 201, 174) > 6.5, 'hill, stairs and octagonal plinth must connect')
    assert.ok(g.height(-167, 164) > g.height(-139, 164), 'higher on the west')
    assert.equal(g.height(-153, 164), null)
    assert.equal(g.height(229, 64), null, 'unbridged garden water')
    assert.ok(walk(g, 242, 87, 64) > 0.6, 'deck reaches the waterside pavilion')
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

test('finish selection and gilded painted beams stay local to the documented buildings', async () => {
  const { cityTile, roofFinish, paving } = await vite.ssrLoadModule('/src/scene/craft.ts')
  const finish = (city, id) => roofFinish(city, id, cityTile(city, id))
  for (const city of cities) {
    const p = new Pen(city, lightState())
    try {
      buildCity(p)
      p.group.traverse((m) => {
        if (!m.isInstancedMesh || m.material !== p.materials.hexi) return
        assert.equal(city.id, 'beijing')
        assert.ok(m.count > 0)
        assert.deepEqual([...new Set(p.siteOf.get(m).values())], ['taihe'])
      })
      assert.equal(finish(city, ''), 'tile')
      if (city.id === 'changan') {
        assert.equal(finish(city, 'hanyuan'), 'rim')
        assert.equal(finish(city, 'dayan'), 'tile')
      }
      if (city.id === 'beijing') {
        assert.equal(finish(city, 'taihe'), 'glaze')
        assert.equal(finish(city, 'zhonglou'), 'darkRim')
        assert.equal(finish(city, 'gulou'), 'rim')
        assert.notEqual(cityTile(city, 'qinian'), cityTile(city, 'taihe'))
        assert.ok(p.group.children.some((m) => m.material === p.materials.hexi))
      }
      if (city.id === 'linan') {
        assert.equal(paving(city, 'deshou'), 'songBrick')
        assert.equal(finish(city, 'deshou'), 'tile')
      }
      if (city.id === 'bianjing') {
        assert.equal(finish(city, 'xuande'), 'glaze')
        assert.notEqual(cityTile(city, 'xuande'), cityTile(city, 'yuxian'))
        assert.equal(finish(city, 'yuxian'), 'tile')
      }
    } finally {
      p.dispose()
    }
  }
})

test('飞鸟从水面、瓦顶和桥面切换，落点在可站立的地面', async () => {
  const { landing } = await vite.ssrLoadModule('/src/scene/skyline.ts')
  for (const [id, points] of [
    [
      'changan',
      [
        [132, -323, 35],
        [98, -282, 0],
      ],
    ],
    [
      'bianjing',
      [
        [392, 120, 26],
        [370, 120, 0],
      ],
    ],
    [
      'linan',
      [
        [-119, -23, 170],
        [-153, 164, 22],
        [229, 64, 26],
      ],
    ],
    [
      'beijing',
      [
        [0, -109, 43],
        [0, -60, 0],
      ],
    ],
  ]) {
    visit(id, (g, p) => {
      for (const [x, z, radius] of points) {
        if (radius > 0) assert.equal(g.height(x, z), null)
        else assert.notEqual(g.height(x, z), null)
        for (const yaw of [0, Math.PI * 0.34, Math.PI]) {
          const land = landing(g, x, z, yaw)
          assert.ok(land, id + ' no landing')
          const [u, v] = land
          assert.ok(Math.hypot(u - x, v - z) <= radius, id + ' landing far from target ' + land)
          assert.notEqual(g.height(u, v), null)
          assert.ok(p.skyline.floor(x, z, yaw) > p.skyline.at(x, z))
        }
      }
    })
  }
  const noLand = {
    city: { walk: [42, 32, 0] },
    height() {
      return null
    },
  }
  assert.equal(landing(noLand, 0, 0, 0), undefined)
})

test('门楼开间与门道分设，明德门、丹凤门和宣德门各通五道', () => {
  for (const [name, centers] of [
    [
      'changan',
      [
        [0, 361],
        [132, -189],
      ],
    ],
    ['bianjing', [[0, -177]]],
  ]) {
    visit(name, (g) => {
      const pitch = (66 + 5.5) / 6
      for (const [x, z] of centers) {
        for (const i of [-2, -1, 0, 1, 2])
          for (const offset of [-1, 0, 1]) walk(g, x + pitch * i + offset, z + 8, z - 8)
        for (const i of [-1.5, -0.5, 0.5, 1.5]) assert.equal(g.height(x + pitch * i, z), null)
      }
      if (name === 'changan') {
        walk(g, 84, 101, 88)
        assert.equal(g.height(76, 92.3), null)
      }
    })
  }
})

test('午门三门直行、两掖门转弯，与内外金水桥分别相通', () =>
  visit('beijing', (g) => {
    const inner = 17 * 0.59
    for (const i of [-2, -1, 0, 1, 2]) {
      walk(g, i * 17 * 0.68, 134, 83)
      if (Math.abs(i) < 2) walk(g, i * inner, 40, -26)
      else {
        // A rider must enter from the side. The face of each wing is solid.
        assert.equal(g.height(i * inner, 29), null)
        for (let j = 0; j <= 80; j++) assert.notEqual(g.height((i * inner * j) / 80, 18), null)
        walk(g, i * inner, 18, -26)
      }
    }
  }))
