import { test, after } from 'node:test'
import assert from 'node:assert/strict'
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
const terrain = await vite.ssrLoadModule('/src/scene/tang/terrain.ts')
const { Pen, lightState } = await vite.ssrLoadModule('/src/scene/pen.ts')
const { Districts } = await vite.ssrLoadModule('/src/scene/tang/districts.ts')

test('最终道路覆盖恢复门洞路心，并保留投影G通道', () => {
  assert.equal(typeof terrain.sealRoadMask, 'function')
  const marks = []
  const g = {
    globalCompositeOperation: 'source-over',
    lineWidth: 0,
    strokeStyle: '',
    beginPath() {},
    moveTo() {},
    lineTo() {},
    stroke() {
      marks.push({
        style: this.strokeStyle,
        width: this.lineWidth,
        operation: this.globalCompositeOperation,
      })
    },
  }
  const p = {
    ground: {
      segments: [
        { a: [2110, -3300], b: [2110, -3100], w: 90, kind: 'avenue' },
        { a: [2000, -3200], b: [2200, -3200], w: 11, kind: 'wall' },
      ],
    },
  }
  terrain.sealRoadMask(p, g)
  assert.equal(marks.length, 3)
  assert.ok(marks.every((m) => m.operation === 'lighten'))
  assert.deepEqual(
    marks.map((m) => m.width),
    [94, 90, 72],
  )
  assert.equal(marks.at(-1).style, 'rgb(254,0,125)')
  assert.equal(g.globalCompositeOperation, 'source-over')
})

test('投影只写阴影通道，不把路面误画成草地或抹掉车辙方向', () => {
  const p = new Pen(
    load().find((c) => c.id === 'changan'),
    lightState(),
  )
  try {
    for (const kind of ['home', 'boundary', 'trees']) {
      const marks = []
      const g = {
        globalCompositeOperation: 'source-over',
        fillStyle: '',
        fillRect(...rect) {
          marks.push({ style: this.fillStyle, operation: this.globalCompositeOperation, rect })
        },
      }
      const district = new Districts(p, g)
      district.place(kind, 400, 2100, 14, 6, 8)
      assert.ok(marks.length >= 2)
      for (const shadow of marks.slice(0, -1)) {
        assert.equal(shadow.operation, 'lighten', `${kind} shadow must preserve existing channels`)
        assert.equal(shadow.style.slice(1, 3), '00', 'no red bare-soil write')
        assert.equal(shadow.style.slice(5, 7), '00', 'no blue direction write')
      }
      assert.equal(marks.at(-1).operation, 'source-over', 'footprint still has a material identity')
      assert.equal(g.globalCompositeOperation, 'source-over', 'restore caller painting mode')
    }
  } finally {
    p.dispose()
  }
})

test('宅院地面以使用过的土为主，园地保持植被覆盖', () => {
  assert.equal(typeof terrain.zoneSoil, 'function')
  assert.ok(terrain.zoneSoil('ward') >= 0.6)
  assert.ok(terrain.zoneSoil('court') >= 0.65)
  assert.ok(terrain.zoneSoil('house') >= terrain.zoneSoil('ward'))
  assert.ok(terrain.zoneSoil('forest') < 0.2)
  assert.ok(terrain.zoneSoil('garden') < terrain.zoneSoil('ward'))
  assert.ok(terrain.zoneSoil('plaza') > terrain.zoneSoil('court'))
})

test('packed road keeps readable loose shoulders without widening the recorded road', () => {
  for (const w of [8, 24, 90, 150]) {
    const bands = terrain.roadBands({ a: [0, 0], b: [0, 500], w, kind: 'road' })
    assert.equal(bands[1].width, w)
    assert.equal(bands[2].width, w - Math.min(18, w * 0.24))
    assert.deepEqual(
      bands.map((b) => b.packed),
      [156, 217, 254],
    )
    assert.ok(bands.every((b) => b.direction === 125))
  }
})

test('terrain shader distinguishes compacted bed and uses nonperiodic, distance-readable wear', () => {
  assert.equal(typeof terrain.terrainMaterial, 'function')
  const p = {
    textures: { get: () => new T.Texture() },
    city: { id: 'changan' },
    ground: { segments: [] },
    uniforms: { night: { value: 0 }, mist: { value: new T.Color() } },
  }
  const mask = new T.Texture()
  const mat = terrain.terrainMaterial(p, mask, new T.Vector3(0, 0, -1))
  const shader = {
    uniforms: {},
    vertexShader: T.ShaderLib.standard.vertexShader,
    fragmentShader: T.ShaderLib.standard.fragmentShader,
  }
  mat.onBeforeCompile(shader)
  assert.equal(shader.uniforms.maskField.value, mask)
  assert.match(shader.fragmentShader, /float compaction=/)
  assert.match(shader.fragmentShader, /mix\(looseSoil,packedSoil,compaction\)/)
  assert.match(shader.fragmentShader, /roughnessFactor=mix\(/)
  assert.match(shader.fragmentShader, /float wheelWear\(/)
  assert.doesNotMatch(shader.fragmentShader, /mod\(p\.x\+6\.85,13\.7\)/)
  assert.match(shader.fragmentShader, /fwidth\(p\.x\)/)
  assert.match(shader.fragmentShader, /groundCoverSoil\(xy,m\.r\)/)
  assert.equal(
    Object.keys(shader.uniforms).filter((k) => shader.uniforms[k].value?.isTexture).length,
    9,
  )
  assert.equal(mat.transparent, false)
  mat.dispose()
})

test('厘米级地表起伏连续稳定，不把裸土变成波浪或抬到脚底以上', () => {
  assert.equal(typeof terrain.soilDisplacement, 'function')
  let low = Infinity,
    high = -Infinity
  for (let x = -90; x <= 90; x += 1.7)
    for (let z = -80; z <= 80; z += 1.9) {
      const y = terrain.soilDisplacement(x, z)
      assert.equal(y, terrain.soilDisplacement(x, z))
      assert.ok(Math.abs(y) <= 0.028)
      assert.ok(Math.abs(y - terrain.soilDisplacement(x + 0.01, z)) < 0.001)
      low = Math.min(low, y)
      high = Math.max(high, y)
    }
  assert.ok(high - low > 0.025)
})

test('近地面网格保持宏观地形和排水沟，细分量有固定上限', () => {
  assert.equal(typeof terrain.closeGroundGeometry, 'function')
  const city = load().find((c) => c.id === 'changan')
  const p = new Pen(city, lightState())
  const geometry = terrain.closeGroundGeometry(p, 60, 2040, false)
  try {
    const attr = geometry.getAttribute('position')
    assert.ok(attr.count > 5000 && attr.count <= 30000)
    assert.ok(geometry.index.count / 3 <= 58000)
    for (let i = 0; i < attr.count; i++) {
      const x = attr.getX(i),
        y = attr.getY(i),
        z = attr.getZ(i)
      const outsideDitch = Math.abs(Math.abs(x) - 65) > 2
      assert.ok(Number.isFinite(y))
      if (outsideDitch) assert.ok(y <= p.ground.elevation(x, z) + 0.099)
    }
    assert.equal(p.ground.obstacles.size, 0, '视觉起伏不新增骑行障碍')
  } finally {
    geometry.dispose()
    p.dispose()
  }
})

test('近地网格与草根共用位移，边缘归零且保留沟槽', () => {
  assert.equal(typeof terrain.fineGroundOffset, 'function')
  const p = new Pen(
    load().find((c) => c.id === 'changan'),
    lightState(),
  )
  const geo = terrain.closeGroundGeometry(p, 60, 2040, false)
  try {
    const a = geo.getAttribute('position')
    for (let i = 0; i < a.count; i += 17) {
      const x = a.getX(i),
        z = a.getZ(i)
      const expected =
        p.ground.elevation(x, z) + 0.065 + terrain.fineGroundOffset(x, z, 60, 2040, 160, true)
      assert.ok(Math.abs(a.getY(i) - expected) < 0.00001)
    }
    // Signed zero is the same geometric height at the patch edge.
    assert.ok(Math.abs(terrain.fineGroundOffset(220, 2040, 60, 2040, 160, true)) < Number.EPSILON)
    assert.ok(terrain.fineGroundOffset(65, 2040, 60, 2040, 160, true) < -0.797)
  } finally {
    geo.dispose()
    p.dispose()
  }
})

test('草根取真实三角面高度，不用解析曲面近似悬空', () => {
  assert.equal(typeof terrain.groundMeshHeight, 'function')
  const p = new Pen(
    load().find((c) => c.id === 'changan'),
    lightState(),
  )
  for (const low of [false, true]) {
    const geo = terrain.closeGroundGeometry(p, 60, 2040, low)
    const mat = new T.MeshBasicMaterial({ side: T.DoubleSide }),
      mesh = new T.Mesh(geo, mat)
    mesh.updateMatrixWorld()
    try {
      for (let i = 0; i < 30; i++) {
        const x = 30.37 + i * 2.77,
          z = 2020.63 + i * 1.97
        const hits = new T.Raycaster(
          new T.Vector3(x, 200, z),
          new T.Vector3(0, -1, 0),
        ).intersectObject(mesh)
        assert.ok(hits.length)
        assert.ok(Math.abs(terrain.groundMeshHeight(geo, x, z) - hits[0].point.y) < 0.00001)
      }
      assert.equal(terrain.groundMeshHeight(geo, 6000, 6000), undefined)
    } finally {
      geo.dispose()
      mat.dispose()
    }
  }
  p.dispose()
})

test('细分窗口有滞回，悬停在分界处不反复分配网格', () => {
  assert.equal(typeof terrain.groundWindowCenter, 'function')
  let centre = [0, 0]
  for (let i = 0; i < 40; i++) {
    centre = terrain.groundWindowCenter(...centre, i % 2 ? 10.1 : 9.9, 0)
    assert.deepEqual(centre, [0, 0])
  }
  assert.deepEqual(terrain.groundWindowCenter(0, 0, 18.2, 0), [20, 0])
  assert.deepEqual(terrain.groundWindowCenter(Infinity, Infinity, 31, -21), [40, -20])
})
