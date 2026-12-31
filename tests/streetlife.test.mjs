import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { createServer } from 'vite'
import { load } from '../scripts/store.mjs'

const vite = await createServer({
  configFile: false,
  logLevel: 'error',
  appType: 'custom',
  optimizeDeps: { noDiscovery: true, include: [] },
  server: { middlewareMode: true, hmr: false, ws: false, watch: null },
})
const { Pen, lightState } = await vite.ssrLoadModule('/src/scene/pen.ts')
const { buildCity } = await vite.ssrLoadModule('/src/scene/city.ts')
const { track, Activity } = await vite.ssrLoadModule('/src/scene/activity.ts')
const street = await vite.ssrLoadModule('/src/scene/tang/streetlife.ts')
const { detour } = await vite.ssrLoadModule('/src/scene/people/itinerary.ts')
const { rides } = await vite.ssrLoadModule('/src/scene/tang/horsemen.ts')
const { randomSource } = await vite.ssrLoadModule('/src/scene/geometry.ts')

const city = load().find((c) => c.id === 'changan')
const pen = new Pen(city, lightState())
buildCity(pen)
const g = pen.ground
after(async () => {
  pen.dispose()
  await vite.close()
})

const ORIGINAL_ROUTES = 64
const ORIGINAL_PEOPLE = 1315
const ORIGINAL_HASH = '559045ab550bc563431d59ef0b09b0b8dc2f0d5e'
const original = city.plan.routes.slice(0, ORIGINAL_ROUTES)
const addedRoutes = city.plan.routes.slice(ORIGINAL_ROUTES)
const paths = street.paths
const stations = street.stations
const routePeople = (rows) => rows.reduce((n, r) => n + r.count, 0)

function routeExpected(routes, x, z, radius) {
  let total = 0
  for (const route of routes) {
    if (route.kind === 'skiff' || route.kind === 'sail') continue
    const len = Math.hypot(route.to[0] - route.from[0], route.to[1] - route.from[1])
    const r = route.kind === 'walk' ? 0.76 : 4
    const loop = 2 * (len + Math.PI * r)
    const n = Math.max(200, Math.ceil(loop / 1.5))
    let inside = 0
    for (let j = 0; j < n; j++) {
      const p = track(route, j / n)
      if (Math.hypot(p.x - x, p.z - z) <= radius) inside++
    }
    total += (route.count * inside) / n
  }
  return total
}
function pathExpected(rows, x, z, radius) {
  let total = 0
  for (const def of rows) {
    let arc = 0
    const len = street.pathLength(def)
    for (let s = 0; s < len; s += 0.5) {
      const p = street.samplePath(def, s)
      if (Math.hypot(p.x - x, p.z - z) <= radius) arc += 0.5
    }
    total += (def.count * arc) / len
  }
  return total
}
function stationCount(x, z, radius) {
  return stations.filter((s) => Math.hypot(s.x - x, s.z - z) <= radius).length
}
function crowdAt(x, z, radius) {
  const old = routeExpected(original, x, z, radius)
  const added = routeExpected(addedRoutes, x, z, radius)
  const pathsHere = pathExpected(paths, x, z, radius)
  const stops = stationCount(x, z, radius)
  return { old, added, paths: pathsHere, stops, total: old + added + pathsHere + stops }
}
function walk(x, z0, z1, step = 0.25) {
  let floor = g.height(x, z0)
  assert.notEqual(floor, null, 'start blocked ' + x + ',' + z0)
  const n = Math.ceil(Math.abs(z1 - z0) / step)
  for (let i = 1; i <= n; i++) {
    const z = z0 + ((z1 - z0) * i) / n
    assert.ok(
      g.canStep(x, z, floor),
      'blocked at ' + x + ',' + z.toFixed(2) + ' ' + floor + ' -> ' + g.height(x, z),
    )
    floor = g.height(x, z)
  }
  return floor
}
function walkLine(a, b, step = 0.25) {
  let floor = g.height(...a)
  assert.notEqual(floor, null, 'start blocked ' + a)
  const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step)
  for (let i = 1; i <= n; i++) {
    const x = a[0] + ((b[0] - a[0]) * i) / n,
      z = a[1] + ((b[1] - a[1]) * i) / n
    assert.ok(
      g.canStep(x, z, floor),
      'blocked at ' + x.toFixed(2) + ',' + z.toFixed(2) + ' ' + floor + ' -> ' + g.height(x, z),
    )
    floor = g.height(x, z)
  }
  return floor
}
function occupancy(x, z, w, d) {
  let blocked = 0,
    total = 0
  for (let X = x; X < x + w; X += 1.5)
    for (let Z = z; Z < z + d; Z += 1.5) {
      total++
      if (g.height(X, Z) === null) blocked++
    }
  return (blocked / total) * 100
}
function minDistanceToWalkers(x, z) {
  let best = Infinity
  for (const route of city.plan.routes) {
    const len = Math.hypot(route.to[0] - route.from[0], route.to[1] - route.from[1])
    const r = route.kind === 'walk' ? 0.76 : 4
    const loop = 2 * (len + Math.PI * r)
    const n = Math.max(80, Math.ceil(loop / 0.5))
    for (let j = 0; j < n; j++) {
      const p = track(route, j / n)
      const d = Math.hypot(p.x - x, p.z - z)
      if (d < best) best = d
    }
  }
  for (const def of paths) {
    const len = street.pathLength(def)
    for (let s = 0; s < len; s += 0.5) {
      const p = street.samplePath(def, s)
      const d = Math.hypot(p.x - x, p.z - z)
      if (d < best) best = d
    }
  }
  return best
}

test('西市入口—朱雀五桥—慈恩寺周边新增路线与定向街流都能连续通行', () => {
  assert.equal(original.length, ORIGINAL_ROUTES)
  assert.equal(routePeople(original), ORIGINAL_PEOPLE)
  assert.equal(
    createHash('sha1').update(JSON.stringify(original)).digest('hex'),
    ORIGINAL_HASH,
    '既有 64 条路线必须保持原样',
  )
  assert.ok(addedRoutes.length > 0, '需要新增热点路线')
  assert.ok(city.plan.routes.length <= 96)
  assert.ok(routePeople(city.plan.routes) <= 1440, '路线总人数超过校验上限')
  assert.ok(
    addedRoutes.some((r) => r.from[0] < -2500 && r.from[1] < 1300),
    '应有西市入口路线',
  )
  assert.ok(
    addedRoutes.some((r) => Math.abs(r.from[0]) > 14 && Math.abs(r.from[0]) < 20),
    '朱雀内侧桥应有独立步行带',
  )
  assert.ok(
    addedRoutes.some((r) => r.from[1] > 4300 && r.from[0] > 2100),
    '慈恩寺前应有路线',
  )
  const westLink = addedRoutes.find(
    (r) =>
      r.from[0] === r.to[0] &&
      Math.abs(r.from[0] - 1460) > 105 / 2 &&
      Math.abs(r.from[0] - 1460) < 70 &&
      Math.min(r.from[1], r.to[1]) <= 3810 &&
      Math.max(r.from[1], r.to[1]) >= 4320,
  )
  assert.ok(westLink, 'x1460 六街西侧路肩应有接近慈恩寺的短接续线，不占车马路心')
  const crossingBridge = addedRoutes.filter(
    (r) => Math.min(r.from[1], r.to[1]) < 1640 && Math.max(r.from[1], r.to[1]) > 1640,
  )
  assert.ok(crossingBridge.length >= 2)
  assert.ok(
    crossingBridge.every((r) => Math.abs(r.from[0]) > 14 && Math.abs(r.from[0]) < 20),
    '礼仪大道只在内侧桥设步行带，不占路心与外侧骑队通行带',
  )

  for (const [index, route] of addedRoutes.entries()) {
    const len = Math.hypot(route.to[0] - route.from[0], route.to[1] - route.from[1])
    const loop = 2 * (len + Math.PI * 0.76)
    const n = Math.max(120, Math.ceil(loop * 2))
    let last = null
    for (let j = 0; j <= n; j++) {
      const { x, z } = track(route, j / n)
      const y = g.height(x, z)
      assert.notEqual(
        y,
        null,
        '新增路线[' +
          (index + ORIGINAL_ROUTES) +
          '] 经过障碍 [' +
          x.toFixed(1) +
          ',' +
          z.toFixed(1) +
          ']',
      )
      if (last !== null)
        assert.ok(
          g.canStep(x, z, last),
          '新增路线[' +
            (index + ORIGINAL_ROUTES) +
            '] 高差过大 [' +
            x.toFixed(1) +
            ',' +
            z.toFixed(1) +
            ']',
        )
      last = y
    }
  }

  assert.equal(paths.length, 2)
  for (const def of paths) {
    assert.equal(def.closed, true)
    assert.equal(def.count % def.groups, 0)
    assert.ok(def.halfWidth >= 0.55 && def.halfWidth <= 1.1)
    const len = street.pathLength(def)
    assert.ok(len > 900)
    const start = street.samplePath(def, 0)
    let last = g.height(start.x, start.z)
    assert.notEqual(last, null)
    for (let s = 0; s <= len; s += 0.5) {
      const p = street.samplePath(def, s)
      const y = g.height(p.x, p.z)
      assert.notEqual(
        y,
        null,
        def.id + ' 街流在 [' + p.x.toFixed(1) + ',' + p.z.toFixed(1) + '] 遇阻',
      )
      assert.ok(g.canStep(p.x, p.z, last), def.id + ' 街流高差过大')
      last = y
      for (const side of [-1, 1]) {
        const nx = p.x + Math.cos(p.yaw) * side * def.halfWidth,
          nz = p.z - Math.sin(p.yaw) * side * def.halfWidth
        assert.notEqual(g.height(nx, nz), null, def.id + ' 半宽采样撞墙或落水')
      }
    }
  }
  const xishi = paths.find((p) => p.id.includes('xishi'))
  const cien = paths.find((p) => p.id.includes('cien'))
  assert.ok(xishi && cien)
  const nearPath = (def, x, z, r = 2.5) => {
    const len = street.pathLength(def)
    for (let s = 0; s < len; s += 0.5) {
      const p = street.samplePath(def, s)
      if (Math.hypot(p.x - x, p.z - z) <= r) return true
    }
    return false
  }
  assert.ok(nearPath(xishi, -2646.5, 844), '西市东门北门道应被定向街流穿过')
  assert.ok(nearPath(xishi, -2646.5, 1176), '西市东门南门道应被定向街流穿过')
  assert.ok(nearPath(cien, 2006, 3817), '慈恩寺坊北门应被街流穿过')
  assert.ok(nearPath(cien, 2006, 4323), '慈恩寺坊南门应被街流穿过')
  assert.ok(
    addedRoutes.some((r) => r.from[0] === 2234.5 && r.to[0] === 2234.5),
    '塔南正门应有进香路线',
  )
  walkLine([2234.5, 4350], [2234.5, 4308])
  walkLine([2006, 3790], [2006, 4350])
  walkLine([1380, 4344], [2540, 4344])
  walkLine([19.2, 1470], [19.2, 1810])
  walkLine([-19.2, 1470], [-19.2, 1810])
})

test('路口过街会让骑队，车马主线与行人横穿在样本中相交', () => {
  for (const route of addedRoutes) {
    if (route.kind !== 'walk' || Math.abs(route.from[0] - route.to[0]) > 1e-6) continue
    const a = Math.min(route.from[1], route.to[1]),
      b = Math.max(route.from[1], route.to[1])
    for (const ride of rides) {
      const z0 = Math.min(ride.from, ride.to),
        z1 = Math.max(ride.from, ride.to)
      if (b < z0 || a > z1) continue
      for (const band of [ride.x - ride.r, ride.x + ride.r])
        assert.ok(
          Math.abs(route.from[0] - band) > 3,
          '新步行道与骑队通行带重叠: ' + route.from[0] + ' vs ' + band,
        )
    }
  }
  assert.ok(rides.some((r) => r.x === 0 && r.from < 990 && r.to > 990))
  assert.ok(rides.some((r) => r.x === 1460 && r.from < 4344 && r.to > 4344))
  const crossing = addedRoutes.find(
    (r) => Math.abs(r.from[1] - 990) < 2 && r.from[0] < 0 && r.to[0] > 0,
  )
  assert.ok(crossing, 'z=990 横街应横穿朱雀大道')
  const templeCross = addedRoutes.find(
    (r) => Math.abs(r.from[1] - 4344) < 2 && r.from[0] < 1460 && r.to[0] > 1460,
  )
  assert.ok(templeCross, '寺前横街应横穿 x=1460 骑队主线')
  const state = { x: 0, z: 0, t: -Infinity, lost: 0 }
  let wait = 0
  for (let i = 0; i < 4; i++) {
    wait = Math.max(
      wait,
      detour(state, -1.5 + i * 0.25, 988, Math.PI / 2, i / 30, [
        { x: 0, z: 989.5, yaw: 0, speed: 1.5 },
      ]),
    )
  }
  assert.ok(wait > 0.25, '横穿行人在骑队逼近时应停下让行')
})

test('热点成组停留与人群密度分层，安静区域保持稀疏', () => {
  const cien = crowdAt(2110, 4080, 300)
  const cienGate = crowdAt(2234.5, 4305, 200)
  const marketGate = crowdAt(-2620, 844, 220)
  const bridge = crowdAt(0, 1640, 160)
  const northJunction = crowdAt(2540, 3790, 150)
  const eastJunction = crowdAt(2540, 4350, 150)
  const westNorth = crowdAt(1460, 3790, 150)
  const westSouth = crowdAt(1460, 4350, 150)
  const quiet = crowdAt(4200, 1900, 250)
  const garden = crowdAt(2115, -4654, 250)

  assert.ok(cien.total >= 48, '慈恩寺周边期望人群不足: ' + JSON.stringify(cien))
  assert.ok(cien.old <= 12, '基线不应已被旧路线填满')
  assert.ok(cienGate.total >= 18, '慈恩寺南门进香/停留不足: ' + JSON.stringify(cienGate))
  assert.ok(cienGate.old <= 4.5)
  assert.ok(marketGate.total >= 24, '西市东门入口不足: ' + JSON.stringify(marketGate))
  assert.ok(marketGate.old <= 12)
  assert.ok(bridge.total >= 32 && bridge.added > 3, '朱雀五桥应保留既有骑队与适量步行人流')
  assert.ok(northJunction.total >= 10, '慈恩寺北横街十字仍过空: ' + JSON.stringify(northJunction))
  assert.ok(eastJunction.total >= 14, '慈恩寺东南横街十字仍过空: ' + JSON.stringify(eastJunction))
  assert.ok(northJunction.added + northJunction.paths + northJunction.stops >= 10)
  assert.ok(eastJunction.added + eastJunction.paths + eastJunction.stops >= 14)
  assert.ok(westNorth.total >= 9, '慈恩寺西北六街路口等候不足: ' + JSON.stringify(westNorth))
  assert.ok(westSouth.total >= 11, '慈恩寺西南六街路口等候不足: ' + JSON.stringify(westSouth))
  assert.ok(westNorth.total > westNorth.old + 3 && westSouth.total > westSouth.old + 4)
  assert.ok(quiet.total <= 1, '安静里坊仍有均匀铺人: ' + JSON.stringify(quiet))
  assert.ok(garden.total <= 1, '宫苑不应被热点人流灌入: ' + JSON.stringify(garden))
  assert.ok(cien.total / Math.max(1, quiet.total) >= 20)

  assert.equal(stations.length, street.budget.stations)
  assert.equal(routePeople(addedRoutes), street.budget.addedPlanRoutePeople)
  assert.equal(routePeople(addedRoutes) + ORIGINAL_PEOPLE, 1440)
  assert.equal(
    paths.reduce((n, p) => n + p.count, 0),
    street.budget.streetPathPeople,
  )
  assert.ok(
    paths.every((p) => p.groups === 2 && p.count % 2 === 0),
    '定向街流按两人成组',
  )
  const clusters = new Map()
  for (const s of stations) {
    clusters.set(s.cluster, (clusters.get(s.cluster) ?? 0) + 1)
    assert.ok(['stand', 'watch', 'browse'].includes(s.task))
    assert.notEqual(g.height(s.x, s.z), null, '停留点落在障碍上: ' + s.id)
    for (const [dx, dz] of [
      [0.65, 0],
      [-0.65, 0],
      [0, 0.65],
      [0, -0.65],
    ])
      assert.notEqual(g.height(s.x + dx, s.z + dz), null, '停留点无转身净空: ' + s.id)
    assert.ok(minDistanceToWalkers(s.x, s.z) > 0.8, '停留点挡住通道: ' + s.id)
  }
  assert.ok((clusters.get('cien-gate') ?? 0) >= 5, '慈恩寺门外应有成组香客')
  assert.ok((clusters.get('cien-pagoda') ?? 0) >= 8, '塔院应有成组礼佛者')
  assert.ok((clusters.get('xishi-gate') ?? 0) >= 6, '西市门内应有成组脚夫/客商')
  assert.ok((clusters.get('zhuque-bridge') ?? 0) >= 4, '五桥应有驻足看客')
  assert.ok((clusters.get('x2540-north') ?? 0) >= 6, '慈恩寺北横街十字应有成组等候者')

  assert.ok((clusters.get('cien-gate') ?? 0) >= 7, '慈恩寺门外应形成队列')
  assert.ok((clusters.get('x2540-north') ?? 0) >= 10, '北横街十字四角应形成等候人群')
  assert.ok((clusters.get('x1460-west') ?? 0) >= 6, 'x1460 六街西侧路肩应有路口等候点')
  assert.ok((clusters.get('x2540-corner') ?? 0) >= 8, '东南横街十字应有成组行旅')
  assert.ok(
    stations.every((s) => !(Math.abs(s.x) < 15 && s.z > 500 && s.z < 5400)),
    '礼仪大道中轴不设摊点停留',
  )
})

test('总人数与实例预算明确，不新增几何或按人头的绘制批次', () => {
  assert.equal(street.budget.originalRoutePeople, 1315)
  assert.equal(street.budget.originalRoutes, 64)
  assert.equal(street.budget.drawcallDelta, 0)
  assert.equal(street.budget.newGeometry, 0)
  assert.equal(street.budget.newMaterials, 0)
  assert.equal(routePeople(city.plan.routes), 1440)
  assert.ok(routePeople(city.plan.routes) <= 1440)
  assert.ok(city.plan.routes.length <= 96)
  const pathPeople = paths.reduce((n, p) => n + p.count, 0)
  const totalCitizens = routePeople(city.plan.routes) + pathPeople + stations.length
  assert.equal(totalCitizens, street.budget.totalCitizens)
  assert.ok(totalCitizens <= 1600)
  assert.ok(stations.length <= 72)
  assert.ok(pathPeople <= 40)

  const snapshot = () => {
    const p = new Pen(city, lightState())
    const a = new Activity(p)
    try {
      return {
        actors: a.actors.map((x) => ({
          from: x.route.from,
          to: x.route.to,
          path: x.path?.id,
          phase: x.phase,
          kind: x.kind,
          k: x.k,
          mate: x.mate ?? null,
        })),
        children: a.group.children.map((m) => m.type + ':' + (m.isInstancedMesh ? 1 : 0)),
      }
    } finally {
      a.dispose()
      p.dispose()
    }
  }
  const first = snapshot()
  const second = snapshot()
  assert.deepEqual(first, second, '人群与相位必须稳定可复现')
  assert.equal(first.actors.length, routePeople(city.plan.routes) + pathPeople)
  assert.ok(
    first.actors.slice(0, 1315).every((a) => !a.path),
    '原 1315 条路线角色顺序不变',
  )
  const random = randomSource(city.seed + 77)
  const expectedOriginal = []
  for (const route of original) {
    const n = route.count,
      offset = random(),
      guard = route.kind === 'attendants'
    for (let i = 0; i < n; i++) {
      const phase = guard ? (i + 0.5) / n : ((i + random() * 0.31) / n + offset) % 1
      const kind = guard ? 1 : Math.floor(random() * 33)
      const k = guard ? 1.05 : 0.88 + random() * 0.2
      expectedOriginal.push({ phase, kind, k })
    }
  }
  assert.equal(expectedOriginal.length, 1315)
  assert.deepEqual(
    first.actors.slice(0, 1315).map(({ phase, kind, k }) => ({ phase, kind, k })),
    expectedOriginal,
    '原 1315 名行人的相位、造型与随机流保持不变',
  )
  assert.equal(first.actors.filter((a) => a.path).length, pathPeople)
  assert.ok(first.children.length <= 2, '不按人头新增 InstancedMesh 绘制批次')
  for (const def of paths) {
    assert.equal(def.groups, 2)
    assert.equal(def.count % 2, 0)
  }
  const pathActors = snapshot().actors.slice(1315 + 125)
  let paired = 0
  for (let i = 0; i < pathActors.length; i++) {
    if (pathActors[i].mate !== null) paired++
  }
  assert.equal(paired, pathActors.length, '定向街流每人都与同伴成组')
})

test('里坊门道、慈恩寺南门、假空档与用地浓淡形成可信结构', () => {
  assert.notEqual(g.height(2234.5, 4323), null, '慈恩寺南门被坊墙封死')
  assert.notEqual(g.height(2234.5, 4305), null, '塔南门洞应可进入')
  walkLine([2234.5, 4350], [2234.5, 4308])
  walkLine([2006, 3790], [2006, 4350])
  const wards = city.plan.zones.filter((z) => z.kind === 'ward')
  for (const {
    rect: [x, z, w, d],
  } of wards) {
    for (const [X, Z] of [
      [x, z + d / 2],
      [x + w, z + d / 2],
    ])
      assert.notEqual(
        g.height(X, Z),
        null,
        '东西坊门未与横街对齐 [' + X.toFixed(1) + ',' + Z.toFixed(1) + ']',
      )
    const ns = [g.height(x + w / 2, z), g.height(x + w / 2, z + d)]
    if (w > 800)
      assert.ok(
        ns.every((v) => v !== null),
        '大坊四门应在主巷中心开敞 [' + x + ',' + z + ']',
      )
    else
      assert.deepEqual(
        ns,
        [null, null],
        '皇城以南小坊应保持东西二门，南北墙不设中央门道 [' + x + ',' + z + ']',
      )
  }
  // 慈恩寺坊的南门直通塔院是明确标注的独立例外，不改变其他小坊制度。
  assert.equal(city.plan.zones.find((z) => z.kind === 'court' && z.rect[1] === 3837).rect[2], 437)
  assert.notEqual(g.height(2006, 3817), null)
  assert.notEqual(g.height(2006, 4323), null)

  // 假空档修正：坊墙退让回到道路宽度加两侧约 8 米路肩，道路中心线不动。
  const roads = [
    [-3640, 46],
    [-2540, 62],
    [2540, 62],
    [3640, 46],
  ]
  for (const [cx, width] of roads)
    assert.ok(
      city.plan.ways.some(
        (w) =>
          w.kind === 'road' && w.width === width && w.points[0][0] === cx && w.points[1][0] === cx,
      ),
      '道路中心线和宽度必须保留 ' + cx,
    )
  for (const rowZ of [3267, 3817]) {
    const row = wards
      .filter((z) => z.rect[1] === rowZ)
      .map((z) => z.rect)
      .sort((a, b) => a[0] - b[0])
    for (const [cx, width] of roads) {
      let found = false
      for (let i = 1; i < row.length; i++) {
        const left = row[i - 1][0] + row[i - 1][2],
          right = row[i][0]
        if (Math.abs((left + right) / 2 - cx) > 5) continue
        const gap = right - left
        assert.ok(
          gap >= width + 12 && gap <= width + 20,
          '坊墙间空档应接近路面加路肩: ' + cx + ' -> ' + gap.toFixed(1),
        )
        assert.ok(left <= cx - width / 2 - 6 && right >= cx + width / 2 + 6)
        found = true
      }
      assert.ok(found, '缺少对应坊墙空档: ' + cx + '@' + rowZ)
    }
  }

  assert.equal(g.height(2110, 4080), null, '大雁塔本体仍应阻挡')
  assert.notEqual(g.height(2110, 4150), null, '塔院前庭保持可通行')
  for (const a of [0, 30, 60, 120, 150, 180, 210, 240, 270, 300]) {
    const r = (a * Math.PI) / 180
    assert.notEqual(g.height(2110 + Math.cos(r) * 30, 4080 + Math.sin(r) * 30), null)
  }

  const north = occupancy(728, 1019, 661, 594)
  const south = occupancy(1511, 4377, 963, 502)
  const parkWard = occupancy(3692, 4377, 1096, 506)
  const cienWest = occupancy(1511, 3817, 477, 506)
  assert.ok(north > 26, '中北部普通坊应保持正常宅院密度: ' + north.toFixed(1))
  assert.ok(south < north - 4, '南城四列坊应保留有依据的较疏梯度: ' + south.toFixed(1))
  assert.ok(
    cienWest >= 5 && cienWest <= 15,
    '慈恩寺坊应寺宅园地混用，既不满铺小院也不空置: ' + cienWest.toFixed(1),
  )
  assert.ok(cienWest < south, '寺坊混合用地应低于普通南坊宅院密度')
  assert.ok(parkWard < north, '临曲江坊保留田圃/林地梯度: ' + parkWard.toFixed(1))
  assert.ok(
    // Connected ordinary parcels replace the rejected detached-estate fabric;
    // temple / southern density gradients above still constrain the land use.
    pen.stats.houses > 145000 && pen.stats.houses < 160000,
    '普通坊连续宅院的实例预算: ' + pen.stats.houses,
  )
})

test('既有路线与新街流的数据生成稳定且不改变原数据顺序', () => {
  const a = JSON.stringify(street.stations)
  const b = JSON.stringify(street.stations)
  assert.equal(a, b)
  assert.deepEqual(
    street.stations.map((s) => s.id),
    [...street.stations.map((s) => s.id)].sort(),
  )
  assert.equal(city.plan.routes[0].from[0], 2089)
  assert.equal(city.plan.routes[20].from[0], 2110)
  assert.equal(city.plan.routes[63].from[0], -34)
  assert.ok(street.budget.addedPlanRoutes === addedRoutes.length)
  assert.ok(street.budget.streetPaths === paths.length)
})
