import * as T from 'three'
import type { Pen } from '../pen'
import { Joinery, coating } from './joinery'
export type Location = { x: number; y: number; z: number; a: number }
type Stamp = Location & { sx: number; sy: number; sz: number; tone: T.Color }
type Collection = {
  items: Stamp[]
  geometry: T.BufferGeometry
  material: T.Material
  range: number
  shadow: boolean
  mesh?: T.InstancedMesh
}
export function shift(origin: Location, x: number, y: number, z: number, a = 0) {
  const c = Math.cos(origin.a),
    s = Math.sin(origin.a)
  return {
    x: origin.x + x * c + z * s,
    z: origin.z + z * c - x * s,
    y: y + origin.y,
    a: origin.a + a,
  }
}

// One upload per family of props. All small painted threads, nails and
// vessels use the same placement as the large model they belong to.
export class Fixtures {
  readonly sets = new Map<string, Collection>()
  readonly coat: T.MeshStandardMaterial
  private last = new T.Vector3(Infinity, Infinity, Infinity)
  private factor = typeof innerWidth !== 'undefined' && innerWidth <= 780 ? 0.78 : 1
  private matrix = new T.Matrix4()
  private frame = new T.Object3D()
  private materials = new Set<T.Material>()
  private maps = new Set<T.Texture>()
  constructor(
    public pen: Pen,
    private site: string,
  ) {
    this.coat = coating(pen)
    this.materials.add(this.coat)
  }
  material(m: T.Material, map?: T.Texture) {
    this.materials.add(m)
    if (map) this.maps.add(map)
    return m
  }
  stamp(
    name: string,
    at: Location,
    make: (b: Joinery) => void,
    range = 142,
    sx = 1,
    sy = sx,
    sz = sx,
    tone = '#ffffff',
    shadow = true,
    mat = this.coat,
    custom?: () => T.BufferGeometry,
  ) {
    if (!this.pen.textures) return
    if (!this.sets.has(name)) {
      const b = new Joinery()
      make(b)
      this.sets.set(name, {
        items: [],
        geometry: custom ? custom() : b.finish(),
        material: mat,
        range,
        shadow,
      })
    }
    const set = this.sets.get(name)!
    const color = new T.Color(tone)
    set.items.push({ ...at, sx, sy, sz, tone: color })
  }
  light(at: Location, scale = 0.48, window = false) {
    this.matrix.makeScale(scale, window ? 2 : scale, scale).setPosition(at.x, at.y, at.z)
    this.pen.lanterns.record(this.matrix, window ? 'window' : 'lantern', true)
  }
  block(at: Location, w: number, d: number, h = 1) {
    const p = this.pen
    p.ground.collision(at.x, at.z, w, d, at.a, at.y)
    if (h > 1.84) {
      const c = Math.abs(Math.cos(at.a)),
        s = Math.abs(Math.sin(at.a))
      const halfW = (c * w + s * d) / 2,
        halfD = (s * w + c * d) / 2
      p.skyline.raise(at.x - halfW, at.z - halfD, at.x + halfW, at.z + halfD, h + at.y)
    }
  }
  finish() {
    for (const [name, c] of this.sets) {
      const mesh = (c.mesh = new T.InstancedMesh(c.geometry, c.material, c.items.length))
      mesh.name = name
      mesh.castShadow = c.shadow
      mesh.receiveShadow = true
      mesh.frustumCulled = false
      mesh.visible = false
      mesh.instanceColor = new T.InstancedBufferAttribute(new Float32Array(c.items.length * 3), 3)
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
      this.pen.infillGroup.add(mesh)
      this.pen.stats.instances += c.items.length
      if (this.site && c.range >= 210)
        this.pen.siteOf.set(mesh, new Map(c.items.map((_, i) => [i, this.site])))
    }
    this.pen.extensions.push(this)
  }
  update(camera: T.Camera) {
    const pos = camera.position
    if (this.last.distanceToSquared(pos) < 3.25 ** 2) return
    this.last.copy(pos)
    const q = this.frame
    for (const c of this.sets.values()) {
      const m = c.mesh!,
        r = c.range * this.factor
      let k = 0
      for (const i of c.items) {
        if ((pos.x - i.x) ** 2 + (pos.z - i.z) ** 2 + (pos.y - i.y) ** 2 > r * r) continue
        q.position.set(i.x, i.y, i.z)
        q.rotation.y = i.a
        q.scale.set(i.sx, i.sy, i.sz)
        q.updateMatrix()
        m.setMatrixAt(k, q.matrix)
        m.setColorAt(k++, i.tone)
      }
      m.count = k
      m.visible = k > 0
      if (k) {
        m.instanceMatrix.needsUpdate = true
        m.instanceColor!.needsUpdate = true
        m.boundingSphere = null
      }
    }
  }
  dispose() {
    for (const c of this.sets.values()) c.geometry.dispose()
    for (const m of this.materials) m.dispose()
    for (const t of this.maps) t.dispose()
    this.sets.clear()
  }
}
