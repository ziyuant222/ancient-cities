import * as T from 'three'
import { socket } from './movement'
import { costumes, rowSize } from './pigment'
import { wardrobe, type Body, type Era, type Role, type Wardrobe } from './wardrobe'
import type { Pen } from '../pen'

export type Costume = {
  role: Role
  skin: number
  coat: T.Color
  trim: T.Color
  drape: T.Color
  features?: [number, number, number]
}
type Batch = { mesh: T.InstancedMesh; member: T.InstancedBufferAttribute }
export const strideFloats = rowSize * 4

/** All actors share the pose texture and material. Only the active meshes have
 * instance buffers. Position, UV and bone buffers are shared by all three LODs. */
export class Company {
  private disposed = false
  private readonly state: Float32Array
  private poses: T.DataTexture
  private materials
  readonly panels = new Map<string, Batch>()
  private readonly leg = new T.Vector3()
  private used = 0
  models: Wardrobe = new Map()
  readonly ready: Promise<void>
  constructor(
    pen: Pen,
    private root: T.Group,
    private limit: number,
    load?: Promise<Wardrobe>,
  ) {
    this.state = new Float32Array(limit * strideFloats)
    const initial = Math.min(64, limit)
    this.poses = new T.DataTexture(
      this.state.subarray(0, initial * strideFloats),
      rowSize,
      initial,
      T.RGBAFormat,
      T.FloatType,
    )
    this.poses.name = 'people: joint transforms'
    this.materials = costumes(pen, this.poses)
    const scheme = pen.city.theme
    const era: Era = scheme === 'capital' ? 'qing' : scheme === 'tang' ? 'tang' : 'song'
    this.ready = (load ?? wardrobe(era)).then((models) => {
      if (this.disposed) {
        for (const person of models.values()) person.lod.forEach((g) => g.dispose())
        return
      }
      this.models = models
    })
    pen.textures!.track('cast-' + era, this.ready)
  }
  begin() {
    this.used = 0
    for (const panel of this.panels.values()) panel.mesh.count = 0
  }
  private batch(body: Body, level: number) {
    const key = body.id + '-' + level
    const saved = this.panels.get(key)
    if (saved) return saved
    const geom = body.lod[level]
    const member = new T.InstancedBufferAttribute(new Float32Array(this.limit), 1)
    member.setUsage(T.DynamicDrawUsage)
    geom.setAttribute('citizen', member)
    const mesh = new T.InstancedMesh(geom, this.materials.mat, this.limit)
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.name = 'citizens/' + key
    mesh.count = 0
    mesh.frustumCulled = false
    mesh.castShadow = level !== 2
    mesh.receiveShadow = true
    mesh.customDepthMaterial = this.materials.depth
    this.root.add(mesh)
    const panel = { mesh, member }
    this.panels.set(key, panel)
    return panel
  }
  enter(
    body: Body,
    level: number,
    at: T.Matrix4,
    person: Costume,
    joints: Float32Array,
    blink: number,
    mouth: number,
    round = 0,
    seal = 0,
    lift = 0,
  ) {
    if (this.used >= this.limit) throw Error('Crowd capacity exceeded')
    const { mesh, member } = this.batch(body, level)
    const row = this.used++,
      i = mesh.count++
    member.setX(i, row)
    mesh.setMatrixAt(i, at)
    const start = row * strideFloats
    this.state.set(joints, start)
    const o = start + 102 * 4
    person.coat.toArray(this.state, o)
    person.trim.toArray(this.state, o + 4)
    person.drape.toArray(this.state, o + 8)
    this.state[o + 3] = person.features?.[0] ?? 0
    this.state[o + 7] = person.features?.[1] ?? 0
    this.state[o + 11] = person.features?.[2] ?? 0
    this.state[o + 12] = body.page
    this.state[o + 13] = person.skin
    this.state[o + 14] = Number(body.woman)
    this.state[o + 15] = body.age
    this.state[o + 27] = lift
    this.state[o + 16] = blink
    this.state[o + 17] = mouth
    this.state[o + 18] = round
    this.state[o + 19] = seal
    this.state[o + 22] = body.lip[1]
    this.state[o + 23] = body.lip[2]
    this.state[o + 20] = body.eyes[1][1]
    this.state[o + 21] = body.eyes[1][0]
    // The knee can move forward while the foot is still behind. A long
    // robe needs the actual two bone chain, including during a sidestep.
    for (let j = 0; j < 6; j++) {
      const slot = j < 3 ? 14 + j : 15 + j
      socket(this.leg, joints, slot, body.J[slot]).toArray(this.state, o + 24 + 4 * j)
    }
  }
  finish() {
    for (const { mesh, member } of this.panels.values()) {
      mesh.visible = mesh.count !== 0
      if (!mesh.count) continue
      for (const attr of [mesh.instanceMatrix, member]) {
        attr.clearUpdateRanges()
        attr.addUpdateRange(0, mesh.count * attr.itemSize)
        attr.needsUpdate = true
      }
    }
    if (this.used) {
      // WebGLTextures updates a single row per range. Upload the active
      // block in one operation instead, growing only in crowded streets.
      const old = this.poses.image.height
      if (this.used > old || (this.used < old / 4 && old > 64)) {
        const n = Math.min(this.limit, Math.max(64, T.MathUtils.ceilPowerOfTwo(this.used)))
        this.poses.dispose()
        this.poses.image = {
          width: rowSize,
          height: n,
          data: this.state.subarray(0, n * strideFloats),
        }
      }
      this.poses.needsUpdate = true
    }
  }
  dispose() {
    this.disposed = true
    for (const { mesh } of this.panels.values()) {
      this.root.remove(mesh)
      mesh.dispose()
    }
    for (const body of this.models.values()) for (const b of body.lod) b.dispose()
    this.poses.dispose()
    this.materials.mat.dispose()
    this.materials.depth.dispose()
    this.panels.clear()
    this.models.clear()
  }
}
