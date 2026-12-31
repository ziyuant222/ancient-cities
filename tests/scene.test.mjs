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
  server: { middlewareMode: true, hmr: false, ws: false, watch: null },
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
test('唐长安的外郭、朱雀大街与坊市按米计，门桥和龙尾道连续可通', () =>
  visit('changan', (g, pen) => {
    const pos = (id) => g.city.sites.find((f) => f.id === id).at
    const [x, z] = pos('hanyuan'),
      [X, Z] = pos('danfeng')
    assert.deepEqual([x - X, Z - z], [0, 610])
    assert.equal(pos('mingde')[1] - pos('zhuquemen')[1], 5020)
    assert.deepEqual(
      g.plan.zones.filter((q) => q.kind === 'bazaar').map((q) => q.rect.slice(2)),
      [
        [927, 1031],
        [927, 1031],
      ],
    )
    assert.equal(g.plan.ways.find((q) => q.width === 127).points[0][0], 0)
    assert.equal(g.plan.ways[0].points[1][0] - g.plan.ways[0].points[0][0], 9721)
    assert.equal(g.plan.ways[0].points[2][1] - g.plan.ways[0].points[1][1], 8651.7)
    const cross = pos('zhuque')[1]
    const southeast = cross - pos('zhuquemen')[1]
    assert.ok(southeast > 1200 && southeast < 1300)
    assert.equal(pos('anren')[1] - cross, 45)
    assert.ok(pos('taiji')[1] < pos('chengtian')[1])
    walk(g, 0, pos('taiji')[1] + 82, pos('taiji')[1] + 16)
    for (const i of [-34, -17, 0, 17, 34]) walk(g, i, cross + 23, cross - 23)
    assert.equal(g.height(9.2, cross), null)
    for (const sign of [-1, 1]) {
      assert.equal(g.height(sign * 65, 1058), null)
      for (const z of [992, 1614, 1667, 2161, 2688, 3240, 3790, 4350, 4906]) {
        for (let x = 61; x <= 69; x += 0.16)
          assert.notEqual(g.height(sign * x, z), null, 'crossing road ditch at ' + z)
      }
    }
    const [ax, az] = pos('anfu')
    let before = g.height(ax - 186, az)
    assert.notEqual(before, null)
    for (let u = -185.75; u < 29; u += 0.25) {
      assert.ok(g.canStep(ax + u, az, before), 'Anfu gate blocked ' + u)
      before = g.height(ax + u, az)
    }
    assert.equal(g.height(ax - 94, az - 28), null, 'lamp tree base')
    const gate = pos('chengtian')[1]
    for (const u of [-14.15, 0, 13.95]) walk(g, u, gate + 14, gate - 14)
    for (const u of [-8, 8]) assert.equal(g.height(u, gate), null)
    walk(g, 0, pos('mingde')[1] + 25, pos('chengtian')[1] - 32)
    const [mx, mz] = pos('xishi')
    walk(g, mx, mz + 700, mz - 368)
    assert.ok(pen.stats.houses > 30000)
    for (const side of [-34, 34]) {
      assert.ok(walk(g, x + side, z + 101, z + 15) > g.elevation(x, z) + 10)
      assert.ok(walk(g, x + side, z + 15, z + 101) < g.elevation(x, z) + 0.2)
    }
    const south = walk(g, x, Z + 126, z + 23)
    assert.ok(south < g.elevation(x, z) + 0.2)
    assert.ok(!g.canStep(x, z + 22, south), '龙尾道分列两侧')
    assert.equal(g.height(x, z), null)
    assert.ok(!g.canStep(x - 15, z + 21, south), 'cannot scale a terrace wall')
    for (const offset of [-128, 0, 129]) walk(g, x + offset, z + 143, z + 107)
    assert.equal(g.height(x + 36, z + 130), null)
    assert.ok(g.elevation(x, z) - g.elevation(X, Z) > 10)
  }))
test('太液池水榭两翼折廊均可循台阶入内，水里不能落马', () =>
  visit('changan', (g) => {
    assert.equal(g.height(2115, -4667), null)
    walk(g, 2115, -4629, -4654)
    for (const turns of [
      [
        [2107, -4654],
        [2087, -4654],
        [2063, -4657],
        [2035, -4664],
        [2011, -4671],
        [1985, -4678],
        [1962, -4683],
        [1962, -4667],
      ],
      [
        [2123, -4654],
        [2144, -4660],
        [2167, -4668],
        [2188, -4675],
        [2214, -4681],
        [2241, -4689],
        [2265, -4696],
        [2265, -4680],
      ],
    ]) {
      let x = 2115,
        z = -4654,
        h = g.height(x, z)
      for (const [X, Z] of turns) {
        const steps = Math.ceil(Math.hypot(X - x, Z - z) * 4)
        for (let i = 1; i <= steps; i++) {
          const u = x + ((X - x) * i) / steps,
            v = z + ((Z - z) * i) / steps
          assert.ok(g.canStep(u, v, h), 'passage at ' + u + ', ' + v)
          h = g.height(u, v)
        }
        x = X
        z = Z
      }
    }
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
        [2110, -3810, 35],
        [2076, -3769, 0],
        [-2955, 844, 0],
        [0, 1640, 0],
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
        [0, 5451.7, 8],
        [2110, -3200, (74.5 + 8.5) / 6],
      ],
    ],
    ['bianjing', [[0, -177]]],
  ]) {
    visit(name, (g) => {
      for (const [x, z, pitch = (66 + 5.5) / 6] of centers) {
        for (const i of [-2, -1, 0, 1, 2])
          for (const offset of [-1, 0, 1]) walk(g, x + pitch * i + offset, z + 8, z - 8)
        for (const i of [-1.5, -0.5, 0.5, 1.5]) assert.equal(g.height(x + pitch * i, z), null)
      }
      if (name === 'changan') {
        const [x, z] = g.city.sites.find((s) => s.id === 'anren').at
        walk(g, x, z + 11, z - 9)
        assert.equal(g.height(x - 4, z), null)
        const [axis, channel] = g.city.sites.find((s) => s.id === 'yudao').at
        for (const delta of [-128, 0, 129]) {
          const u = axis + delta
          walk(g, u, channel + 16, channel - 16)
          for (const dir of [-1, 1]) {
            const edge = channel + 3.4 * dir
            assert.ok(Math.abs(g.height(u, edge - 0.015) - g.height(u, edge + 0.015)) < 0.05)
          }
        }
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
test('朱雀大街外桥、丹凤门外与南北大道的骑队整圈可通行', async () => {
  const { rides, courseAt } = await vite.ssrLoadModule('/src/scene/tang/horsemen.ts')
  visit('changan', (g) => {
    for (const route of rides) {
      const length = 2 * (route.to - route.from + Math.PI * route.r)
      const samples = Math.ceil(length * 2)
      let previous = courseAt(route, 0)
      let last = g.height(previous.x, previous.z)
      assert.notEqual(last, null)
      for (let j = 1; j <= samples; j++) {
        const current = courseAt(route, (length * j) / samples)
        const { x, z } = current
        assert.ok(Math.hypot(x - previous.x, z - previous.z) <= 0.501)
        assert.ok(
          g.canStep(x, z, last),
          '骑队需绕行 ' +
            x.toFixed(2) +
            ',' +
            z.toFixed(2) +
            ' at ' +
            last +
            ' next ' +
            g.height(x, z),
        )
        last = g.height(x, z)
        previous = current
      }
    }
  })
})
test('西市行人提前侧让快马，擦肩时不闪到另一边', async () => {
  const { yieldToRider } = await vite.ssrLoadModule('/src/scene/tang/passing.ts')
  for (const fps of [24, 30, 60]) {
    let last = 0,
      closest = 20,
      displaced = 0
    for (let i = 0; i <= fps * 2; i++) {
      const dz = -13 + (i / fps) * (14.1 + 1.46)
      const dx = 0.032 * Math.sin((i / fps) * 9)
      const d = yieldToRider(dx, dz, 0, 0, -14.1, last, 1 / fps)
      assert.ok(Math.abs(d - last) * fps < 2.17, 'unexpected lateral speed')
      if (Math.abs(dz) < 1.7 && Math.abs(last) > 0.213) assert.equal(Math.sign(d), Math.sign(last))
      if (dz < -2.65) displaced = Math.max(displaced, Math.abs(d))
      closest = Math.min(closest, Math.hypot(dx + d, dz))
      last = d
    }
    assert.ok(displaced > 0.689)
    assert.ok(closest > 0.936)
    assert.ok(Math.abs(last) < 0.086)
  }
})
test('骑队近景在腰腹、肩颈和四蹄之间共用一张闭合表面', async () => {
  const { courser } = await vite.ssrLoadModule('/src/scene/tang/courser.ts')
  const mesh = courser(true)
  const a = mesh.getAttribute('position'),
    joints = mesh.getAttribute('joint'),
    idx = mesh.index.array
  const edge = new Map()
  const add = (i, j) => {
    const k = Math.min(i, j) * a.count + Math.max(i, j)
    edge.set(k, (edge.get(k) ?? 0) + (i > j ? 1 : -1))
  }
  const points = new Set()
  let triangles = 0
  const feet = new Set()
  for (let n = 0; n < idx.length; n += 3) {
    const i = idx[n],
      j = idx[n + 1],
      k = idx[n + 2]
    if (joints.getX(i) !== 8) continue
    assert.equal(joints.getX(j), 8)
    assert.equal(joints.getX(k), 8)
    add(i, j)
    add(j, k)
    add(k, i)
    points.add(i)
    points.add(j)
    points.add(k)
    triangles++
    if (a.getY(i) < 0.116) feet.add(Math.sign(a.getX(i)) + 2 * Math.sign(a.getZ(i)))
  }
  assert.equal(feet.size, 4)
  for (const data of [a.array, mesh.getAttribute('normal').array])
    assert.ok(data.every(Number.isFinite))
  assert.ok(
    [...edge.values()].every((d) => d === 0),
    '表面不能有开边或反向的面',
  )
  assert.equal(points.size - edge.size + triangles, 2, '身体应连通且无穿孔')
  mesh.dispose()
})
