import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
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
const { scholarTree, crownFrame } = await vite.ssrLoadModule('/src/scene/tang/scholarTree.ts')
const { Districts } = await vite.ssrLoadModule('/src/scene/tang/districts.ts')
const { Pen, lightState } = await vite.ssrLoadModule('/src/scene/pen.ts')
const { tree: landmarkTree } = await vite.ssrLoadModule('/src/scene/life.ts')
const { canopyMaterial } = await vite.ssrLoadModule('/src/scene/tang/canopyMaterial.ts')
const city = load().find((c) => c.id === 'changan')
const signature = (g) =>
  createHash('sha256').update(Buffer.from(g.attributes.position.array.buffer)).digest('hex')
const dispose = (tree) =>
  new Set([tree.leaves, tree.branches, tree.stems, ...(tree.canopies || [])]).forEach((g) =>
    g?.dispose(),
  )

test('three repeatable branch architectures replace the single cloned crown', () => {
  const trees = [0, 1, 2].map((variant) => scholarTree(variant))
  const repeat = scholarTree(1)
  try {
    assert.equal(new Set(trees.map((t) => signature(t.branches))).size, 3)
    assert.equal(new Set(trees.map((t) => signature(t.leaves))).size, 3)
    assert.equal(signature(trees[1].leaves), signature(repeat.leaves))
    assert.equal(signature(trees[1].branches), signature(repeat.branches))
  } finally {
    ;[...trees, repeat].forEach(dispose)
  }
})

function outline(g) {
  const p = g.attributes.position
  return Array.from({ length: 24 }, (_, i) => {
    const a = (i * Math.PI) / 12
    let edge = -Infinity
    for (let j = 0; j < p.count; j++)
      edge = Math.max(edge, p.getX(j) * Math.cos(a) + p.getZ(j) * Math.sin(a))
    return edge
  })
}

test('all canopy LODs keep the same lobed envelope with bounded geometry', () => {
  for (let variant = 0; variant < 3; variant++) {
    const tree = scholarTree(variant)
    try {
      assert.equal(tree.canopies?.length, 3, 'each template supplies its own three crown LODs')
      assert.equal(tree.canopies[0], tree.leaves)
      const outlines = tree.canopies.map(outline)
      for (let lod = 0; lod < 3; lod++) {
        const g = tree.canopies[lod]
        assert.ok(g.index.count / 3 <= [1600, 320, 48][lod], 'foliage triangle budget')
        assert.ok(g.attributes.color, 'local leaf-cluster occlusion must not be flat instance tint')
        assert.ok(g.attributes.position.array.every(Number.isFinite))
        for (let i = 0; i < 24; i++)
          assert.ok(Math.abs(outlines[0][i] - outlines[lod][i]) < 0.085, 'no shrinking far crown')
        g.computeBoundingBox()
        assert.ok(g.boundingBox.max.y < 0.61)
        assert.ok(g.boundingBox.min.y > -0.7, 'foliage leaves headroom below crown')
        assert.ok(g.boundingBox.max.x <= 0.56 && g.boundingBox.min.x >= -0.56)
        assert.ok(g.boundingBox.max.z <= 0.56 && g.boundingBox.min.z >= -0.56)
        if (lod) {
          const near = tree.leaves.boundingBox
          assert.ok(Math.abs(near.max.y - g.boundingBox.max.y) < 0.045, 'canopy top does not jump')
          assert.ok(Math.abs(near.min.y - g.boundingBox.min.y) < 0.045, 'canopy base does not jump')
        }
      }
      assert.ok(tree.stems.index.count / 3 < 80, 'far fork geometry remains cheap')
      assert.ok(tree.stems.attributes.position.count > 70, 'far tree retains forks, not a pole')
    } finally {
      dispose(tree)
    }
  }
})

test('leaf-cluster roots meet woody branch tips in the same physical frame', () => {
  for (let variant = 0; variant < 3; variant++) {
    const tree = scholarTree(variant)
    try {
      const p = tree.leaves.attributes.position
      const woody = tree.branches.attributes.position
      for (let lobe = 0; lobe < 9; lobe++) {
        // Twelve sprays of nine vertices; bottom-middle is the texture stem.
        const k = lobe * 12 * 9 + 1
        const root = new T.Vector3(
          p.getX(k) * crownFrame.width,
          p.getY(k) * crownFrame.height + crownFrame.base,
          p.getZ(k) * crownFrame.width,
        )
        let distance = Infinity
        for (let i = 0; i < woody.count; i++)
          distance = Math.min(
            distance,
            root.distanceTo(new T.Vector3().fromBufferAttribute(woody, i)),
          )
        assert.ok(
          distance < 0.025,
          'leaf fan grows from a tapered twig, not an unrelated floating crown',
        )
      }
    } finally {
      dispose(tree)
    }
  }
})

test('district tree variants share collision records and never move with LOD', () => {
  const p = new Pen(city, lightState())
  // Canvas is only used as a stamp sink; the geometry and collision objects are real.
  const district = new Districts(p, { fillRect() {}, fillStyle: '' })
  const planted = Array.from({ length: 15 }, (_, i) => [
    900 + (i % 5) * 13,
    5500 + Math.floor(i / 5) * 14,
  ])
  try {
    for (const [x, z] of planted) district.place('trees', x, z, 7, 10, 7, 0, 0.5)
    district.finish()
    const camera = new T.PerspectiveCamera()
    const positionsAt = (distance) => {
      camera.position.set(926, p.ground.elevation(926, 5514) + 2, 5514 + distance)
      district.update(camera)
      const crowns = p.infillGroup.children.filter((m) => m.visible && m.name.startsWith('槐冠'))
      assert.ok(crowns.length >= 2, 'equal-size trees use different geometry, not only scaling')
      assert.ok(crowns.every((m) => m.material.vertexColors && m.material.alphaTest > 0))
      for (const mesh of crowns) {
        const map = mesh.material.map
        assert.ok(map?.isDataTexture, 'a bounded leaf mask must also govern the shadow pass')
        const { data, width, height } = map.image
        assert.ok(
          data.some((value, i) => i % 4 === 3 && value > 192),
          'the bounded mask retains opaque leaves',
        )
        for (let x = 0; x < width; x++) {
          assert.equal(data[x * 4 + 3], 0, 'top edge must stay transparent')
          assert.equal(
            data[((height - 1) * width + x) * 4 + 3],
            0,
            'bottom edge must stay transparent',
          )
        }
        for (let y = 0; y < height; y++) {
          assert.equal(data[y * width * 4 + 3], 0, 'left edge must stay transparent')
          assert.equal(data[(y * width + width - 1) * 4 + 3], 0, 'right edge must stay transparent')
        }
      }
      return crowns
        .flatMap((m) => {
          const points = []
          for (let i = 0; i < m.count; i++) {
            const matrix = new T.Matrix4()
            m.getMatrixAt(i, matrix)
            points.push([matrix.elements[12], matrix.elements[14]])
          }
          return points
        })
        .sort((a, b) => a[0] - b[0] || a[1] - b[1])
    }
    const expected = [...planted].sort((a, b) => a[0] - b[0] || a[1] - b[1])
    for (const distance of [0, 150, 600]) {
      assert.deepEqual(positionsAt(distance), expected)
      assert.ok(p.infillGroup.children.some((m) => m.visible && m.name.startsWith('槐干')))
      for (const [x, z] of planted) {
        assert.equal(p.ground.height(x, z), null, 'the rendered trunk remains at its collider')
        assert.notEqual(p.ground.height(x + 1.2, z), null, 'do not add crown-sized collisions')
      }
    }
    assert.deepEqual(positionsAt(750), expected)
    assert.ok(
      !p.infillGroup.children.some((m) => m.visible && m.name.startsWith('槐干')),
      'subpixel woody forks are culled past 650m, while the crown remains',
    )
    assert.ok(p.infillGroup.children.length <= 15, 'at most 3 variants × 5 instanced batches')
    assert.equal(p.stats.trees, planted.length)
    assert.equal(p.stats.instances, planted.length)
  } finally {
    p.dispose()
  }
})

test('Changan landmark pines use layered needle clusters without changing other cities', () => {
  for (const id of ['changan', 'beijing']) {
    const p = new Pen(
      load().find((c) => c.id === id),
      lightState(),
    )
    const original = signature(p.shapes.needles)
    try {
      landmarkTree(p, 900, 5500, 10, 'pine')
      if (id === 'changan') {
        assert.notEqual(signature(p.shapes.needles), original, 'palace pines bypass Districts')
        assert.ok(p.shapes.needles.attributes.color, 'tier undersides carry local shade')
        assert.ok(p.shapes.needles.index.count / 3 <= 600)
        assert.ok(p.materials.needles.map?.isDataTexture)
        assert.ok(p.materials.needles.vertexColors)
        const template = p.shapes.needles
        landmarkTree(p, 915, 5500, 10, 'pine')
        assert.equal(p.shapes.needles, template, 'all landmark pines share one geometry')
      } else assert.equal(signature(p.shapes.needles), original)
      assert.ok(p.stats.trees > 0)
      assert.ok([...p.batches.values()].some((b) => b.shape === 'needles'))
    } finally {
      p.dispose()
    }
  }
})

test('landmark pine geometry, material and owned texture are each disposed once', () => {
  const p = new Pen(city, lightState())
  const disposed = { originalShape: 0, originalMaterial: 0, shape: 0, material: 0, map: 0 }
  p.shapes.needles.addEventListener('dispose', () => disposed.originalShape++)
  p.materials.needles.addEventListener('dispose', () => disposed.originalMaterial++)
  landmarkTree(p, 900, 5500, 10, 'pine')
  p.shapes.needles.addEventListener('dispose', () => disposed.shape++)
  p.materials.needles.addEventListener('dispose', () => disposed.material++)
  p.materials.needles.map.addEventListener('dispose', () => disposed.map++)
  landmarkTree(p, 915, 5500, 10, 'pine')
  p.dispose()
  assert.deepEqual(disposed, {
    originalShape: 1,
    originalMaterial: 1,
    shape: 1,
    material: 1,
    map: 1,
  })
})

test('rounded leaf masks retain crown coverage through every mip level', () => {
  for (const kind of ['leaves', 'needles']) {
    const material = canopyMaterial(kind, lightState())
    try {
      let { width, data } = material.map.image
      let alpha = Array.from({ length: width * width }, (_, i) => data[i * 4 + 3] / 255)
      const meanColor =
        data.reduce((sum, value, i) => sum + (i % 4 === 0 ? value : 0), 0) / (width * width)
      assert.ok(meanColor > 150, 'transparent texels must not blacken distant leaf mipmaps')
      while (width >= 1) {
        const coverage = alpha.filter((a) => a >= material.alphaTest).length / alpha.length
        assert.ok(coverage >= 0.34, `${kind} at mip ${width}: crown coverage ${coverage}`)
        if (width >= 16) assert.ok(coverage < 0.72, 'leaf gaps must remain visible')
        if (width === 1) break
        const next = width / 2,
          downsampled = []
        for (let y = 0; y < next; y++)
          for (let x = 0; x < next; x++)
            downsampled.push(
              (alpha[2 * y * width + 2 * x] +
                alpha[2 * y * width + 2 * x + 1] +
                alpha[(2 * y + 1) * width + 2 * x] +
                alpha[(2 * y + 1) * width + 2 * x + 1]) /
                4,
            )
        alpha = downsampled
        width = next
      }
    } finally {
      material.dispose()
    }
  }
})
