import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three'
import { load } from '../scripts/store.mjs'

const vite = await createServer({
  configFile: false,
  logLevel: 'error',
  appType: 'custom',
  optimizeDeps: { noDiscovery: true, include: [] },
  server: { middlewareMode: true, hmr: false, ws: false, watch: null },
})
after(() => vite.close())
const buildingsModule = await vite.ssrLoadModule('/src/scene/tang/buildings.ts')
const { building, dims } = buildingsModule
const capital = await vite.ssrLoadModule('/src/scene/tang/capital.ts')
const { palacePrecinct } = await vite.ssrLoadModule('/src/scene/tang/courts.ts')
const { Districts } = await vite.ssrLoadModule('/src/scene/tang/districts.ts')
const { Pen, lightState } = await vite.ssrLoadModule('/src/scene/pen.ts')
const changan = load().find((city) => city.id === 'changan')

class RecordedDistricts extends Districts {
  placements = []
  place(kind, x, z, w, h, d, angle = 0, shade = 0.5) {
    this.placements.push({ kind, x, z, w, h, d, angle, shade })
    super.place(kind, x, z, w, h, d, angle, shade)
  }
}

function visit(run) {
  const p = new Pen(changan, lightState())
  const district = new RecordedDistricts(p)
  try {
    return run(district, p)
  } finally {
    p.dispose()
  }
}

test('宅屋有矮屋、五间正房和作坊三种独立轮廓，不只是同一模板缩放', () => {
  for (const kind of ['cottage', 'residence', 'workshop']) {
    assert.ok(dims[kind], `缺少独立宅屋类型 ${kind}`)
    const meshes = [0, 1, 2].map((lod) => building({}, kind, lod))
    try {
      const counts = meshes.map((geometry) => geometry.getAttribute('position').count)
      assert.ok(counts[0] > counts[1] * 2, `${kind} 近景才保留细木作和瓦垄`)
      assert.ok(counts[1] > counts[2] * 3, `${kind} 远景卸下门窗细节`)
      assert.ok(counts[2] < 100, `${kind} 远景预算`)
      for (const geometry of meshes) {
        assert.ok(geometry.getAttribute('position').array.every(Number.isFinite))
        assert.ok(geometry.getAttribute('normal').array.every(Number.isFinite))
        geometry.computeBoundingBox()
        assert.ok(
          geometry.boundingBox.max.y <= dims[kind][1] * 1.53,
          `${kind} 真实屋顶必须在飞行包络内`,
        )
      }
    } finally {
      meshes.forEach((geometry) => geometry.dispose())
    }
  }
  assert.equal(
    new Set(['home', 'cottage', 'residence', 'workshop'].map((kind) => dims[kind].join(','))).size,
    4,
  )
})

test('住宅中景保留侧窗、墙基与檐下体块，屋背不是白色空盒', () => {
  for (const kind of ['home', 'cottage', 'residence', 'workshop']) {
    assert.ok(dims[kind], `缺少 ${kind}`)
    const geometry = building({}, kind, 1)
    try {
      const positions = geometry.getAttribute('position')
      const finish = geometry.getAttribute('finishId')
      let sideWindows = 0
      let rearWindows = 0
      let masonry = 0
      for (let i = 0; i < positions.count; i++) {
        if (
          finish.getX(i) === 4 &&
          Math.abs(positions.getX(i)) > dims[kind][0] * 0.48 &&
          Math.abs(positions.getZ(i)) < dims[kind][2] * 0.4
        )
          sideWindows++
        if (finish.getX(i) === 4 && positions.getZ(i) < -dims[kind][2] * 0.43) rearWindows++
        if (finish.getX(i) === 12) masonry++
      }
      assert.ok(sideWindows > 0, `${kind} 中景侧窗缺失`)
      assert.ok(rearWindows > 0, `${kind} 中景背窗缺失`)
      assert.ok(masonry > 0, `${kind} 中景砖砌墙裙缺失`)
    } finally {
      geometry.dispose()
    }
  }
})

test('远景住宅墙面不穿出屋檐，飞行包络覆盖真实挑檐与屋脊', () => {
  for (const kind of ['home', 'cottage', 'residence', 'workshop']) {
    const geometry = building({}, kind, 2)
    try {
      const positions = geometry.getAttribute('position')
      const finish = geometry.getAttribute('finishId')
      for (let i = 0; i < positions.count; i++) {
        // Hip-roof residence has no gable; gable tops are inside the roof.
        if (
          finish.getX(i) === 0 &&
          Math.abs(positions.getX(i)) >= dims[kind][0] * 0.499 &&
          Math.abs(positions.getZ(i)) >= dims[kind][2] * 0.44
        )
          assert.ok(positions.getY(i) <= dims[kind][1], `${kind} 墙角穿出瓦檐`)
      }
    } finally {
      geometry.dispose()
    }
  }
  assert.equal(typeof buildingsModule.buildingEnvelope, 'function')
  for (const kind of Object.keys(dims)) {
    const extent = buildingsModule.buildingEnvelope(kind)
    for (const lod of [0, 1, 2]) {
      const geometry = building({}, kind, lod)
      try {
        const positions = geometry.getAttribute('position')
        for (let i = 0; i < positions.count; i++) {
          assert.ok(
            Math.abs(positions.getX(i)) <= extent[0] * dims[kind][0] + 0.001,
            `${kind} 横向挑檐超出包络`,
          )
          assert.ok(positions.getY(i) <= extent[1] * dims[kind][1] + 0.001, `${kind} 屋脊超出包络`)
          assert.ok(
            Math.abs(positions.getZ(i)) <= extent[2] * dims[kind][2] + 0.001,
            `${kind} 纵向挑檐超出包络`,
          )
        }
      } finally {
        geometry.dispose()
      }
    }
  }
})

test('旋转放大的殿屋实例，其真实屋顶各顶点都受到飞行碰撞保护', () => {
  visit((district, p) => {
    for (const [index, kind] of ['court', 'home', 'residence'].entries()) {
      const x = 600 + index * 130,
        z = 1800,
        w = dims[kind][0] * 1.9,
        h = dims[kind][1] * 1.2,
        d = dims[kind][2] * 1.45,
        angle = Math.PI * 0.27,
        y = p.ground.elevation(x, z)
      district.place(kind, x, z, w, h, d, angle)
      const geometry = building({}, kind, 0)
      try {
        const positions = geometry.getAttribute('position')
        for (let i = 0; i < positions.count; i++) {
          const u = (positions.getX(i) * w) / dims[kind][0],
            v = (positions.getZ(i) * d) / dims[kind][2],
            roof = y + (positions.getY(i) * h) / dims[kind][1],
            X = x + Math.cos(angle) * u + Math.sin(angle) * v,
            Z = z - Math.sin(angle) * u + Math.cos(angle) * v
          assert.ok(p.skyline.at(X, Z) + 0.001 >= roof, `${kind} 实例顶点 ${i} 超出飞行包络`)
        }
      } finally {
        geometry.dispose()
      }
    }
  })
})

test('坊内生成不同宅院组合，固定种子可重放且沿用实体碰撞和飞行包络', () => {
  assert.equal(typeof capital.residential, 'function', '宅院组合入口应可独立验证')
  const zone = { kind: 'ward', rect: [500, 1750, 400, 390] }
  const first = visit((district, p) => {
    p.random(713, () => capital.residential(district, zone))
    const types = new Set(district.placements.map((placement) => placement.kind))
    for (const type of ['cottage', 'residence', 'workshop', 'portal'])
      assert.ok(types.has(type), type)
    const buildings = district.placements.filter((placement) =>
      ['cottage', 'residence', 'workshop'].includes(placement.kind),
    )
    assert.ok(buildings.length > 35)
    for (const item of buildings) {
      assert.equal(p.ground.height(item.x, item.z), null, `${item.kind} 骑行不得穿墙`)
      assert.ok(
        p.skyline.at(item.x, item.z) > p.ground.elevation(item.x, item.z) + item.h,
        `${item.kind} 飞行应避开屋顶`,
      )
    }
    for (const gate of district.placements.filter((item) => item.kind === 'portal' && item.w < 8)) {
      for (let step = -3; step <= 3; step += 0.25)
        assert.notEqual(
          p.ground.height(gate.x, gate.z + step),
          null,
          '院门中央和前后不得被墙或房屋封死',
        )
    }
    return district.placements
  })
  const second = visit((district, p) => {
    p.random(713, () => capital.residential(district, zone))
    return district.placements
  })
  assert.deepEqual(first, second)
})

test('住宅院门真实横梁不碰骑乘视点，近中远景中央净空至少3.1米', () => {
  visit((district, p) => {
    p.random(713, () =>
      capital.residential(district, { kind: 'ward', rect: [500, 1750, 400, 390] }),
    )
    const gates = district.placements.filter((item) => item.kind === 'portal' && item.w < 8)
    assert.ok(gates.length > 20, '必须检查生成的住宅院门，不能因抬高门楼而漏选')
    const material = new MeshBasicMaterial({ side: DoubleSide })
    const ray = new Raycaster()
    try {
      for (const lod of [0, 1, 2]) {
        const geometry = building({}, 'portal', lod)
        try {
          const mesh = new Mesh(geometry, material)
          for (const gate of gates) {
            const floor = p.ground.elevation(gate.x, gate.z)
            mesh.position.set(gate.x, floor, gate.z)
            mesh.scale.set(
              gate.w / dims.portal[0],
              gate.h / dims.portal[1],
              gate.d / dims.portal[2],
            )
            mesh.rotation.y = gate.angle
            mesh.updateMatrixWorld(true)
            for (const dx of [-0.35, 0, 0.35]) {
              const origin = new Vector3(dx, 2.559, 3).applyEuler(mesh.rotation).add(mesh.position)
              ray.set(origin, new Vector3(0, 0, -1).applyEuler(mesh.rotation))
              ray.near = 0
              ray.far = 6
              assert.equal(
                ray.intersectObject(mesh).length,
                0,
                `LOD${lod} 院门横梁穿过2.559米骑乘视点`,
              )
              for (const side of [-1, 1]) {
                const below = new Vector3(dx, 0.1, side * gate.d * 0.475)
                  .applyEuler(mesh.rotation)
                  .add(mesh.position)
                ray.set(below, new Vector3(0, 1, 0))
                ray.far = 12
                const overhead = ray.intersectObject(mesh)[0]
                assert.ok(overhead, `LOD${lod} 净空射线必须实际命中门梁或屋面`)
                assert.ok(
                  overhead.point.y - floor >= 3.1,
                  `LOD${lod} 院门净空${(overhead.point.y - floor).toFixed(3)}米，小于骑手含头部所需3.1米`,
                )
              }
            }
          }
        } finally {
          geometry.dispose()
        }
      }
    } finally {
      material.dispose()
    }
  })
})

test('含元殿以北的附属院落以廊庑联系，610米前庭不增建', () => {
  visit((district, p) => {
    p.random(changan.seed + 251, () => palacePrecinct(district))
    const [x, z] = changan.sites.find((site) => site.id === 'hanyuan').at
    const gate = changan.sites.find((site) => site.id === 'danfeng')
    assert.equal(gate.at[1] - z, 610)
    const northernLinks = district.placements.filter(
      (item) => item.kind === 'gallery' && item.z < z - 305,
    )
    assert.ok(northernLinks.length >= 24, '北侧殿群需要独立院落和侧廊，不应只有三座孤立殿屋')
    const southernFill = district.placements.filter(
      (item) =>
        item.z > z + 145 &&
        item.z < gate.at[1] - 15 &&
        Math.abs(item.x - x) < 320 &&
        item.kind !== 'trees',
    )
    assert.deepEqual(southernFill, [], '朝会前庭保持开阔')
    for (let dz = 145; dz < 595; dz += 5) {
      assert.notEqual(p.ground.height(x, z + dz), null)
    }
  })
})
