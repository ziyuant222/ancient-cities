import * as T from 'three'
import type { Pen } from '../pen'
import { building, dims, type House, type Quality } from './buildings'
import { Joinery, coating, Surface as S } from './joinery'
import { scholarTree } from './scholarTree'

type Species = House | 'trees'
type Piece = {
  x: number
  y: number
  z: number
  w: number
  h: number
  d: number
  a: number
  shade: number
}
type Bin = {
  items: Piece[]
  dims: number[]
  shape: T.BufferGeometry
  material: T.Material
  mesh?: T.InstancedMesh
}

function stems() {
  const b = new Joinery()
  b.beam([0, -0.6, 0], [0.18, 6.57, 0], 0.441, '#57402e', S.Wood)
  return b.finish()
}
// A single, stable record drives footprints, collision, roof clearance and all
// levels of detail. The camera only reassigns records to GPU buffers, never houses.
export class Districts {
  private objects = new Map<Species, Piece[]>()
  private decks: { bins: Bin[]; type: Species; items: Piece[] }[] = []
  private mats: T.Material[] = []
  private bins: Bin[] = []
  private last = new T.Vector3(Infinity, Infinity, Infinity)

  private low = typeof innerWidth !== 'undefined' && innerWidth <= 780
  constructor(
    public p: Pen,
    private g?: CanvasRenderingContext2D,
  ) {}
  lane(x: number, z: number, w: number, d: number) {
    if (!this.g) return
    this.g.fillStyle = w > d ? '#ed00e7' : '#ec0076'
    this.g.fillRect(x, z, w, d)
  }
  place(
    kind: Species,
    x: number,
    z: number,
    w: number,
    h: number,
    d: number,
    angle = 0,
    shade = 0.5,
  ) {
    const tree = kind === 'trees',
      wall = ['rampart', 'boundary', 'garden'].includes(kind)
    const p = this.p
    const y = p.ground.elevation(x, z)
    if (this.g) {
      if (!this.objects.has(kind)) this.objects.set(kind, [])
      this.objects.get(kind)!.push({ x, y, z, w, h, d, a: angle, shade })
    }
    const c = Math.abs(Math.cos(angle)),
      s = Math.abs(Math.sin(angle))
    const u = (w * c + d * s) * 0.5,
      v = (d * c + w * s) * 0.5
    const extent = tree ? 0 : wall ? 0.15 : 1.61
    const top = y + h + (wall ? 0.8 : tree ? 0 : h * 0.53)
    p.skyline.raise(x - u - extent, z - v - extent, x + u + extent, z + v + extent, top)
    if (kind === 'gallery') {
      for (const k of [-1, 1]) {
        const dz = k * d * 0.448
        p.ground.collision(x + dz * Math.sin(angle), z + dz * Math.cos(angle), w, 0.18, angle, y)
      }
    } else if (kind === 'portal') {
      for (const k of [-1, -1 / 3, 1 / 3, 1]) {
        const dx = k * w * 0.5
        p.ground.collision(x + dx * Math.cos(angle), z - dx * Math.sin(angle), 0.37, d, angle, y)
      }
    } else if (tree) {
      p.ground.collision(x, z, 0.39, 0.39, 0, y)
      p.stats.trees++
    } else {
      const shop = kind === 'front' || kind === 'upper'
      const back = shop ? -0.096 * d : 0
      p.ground.collision(
        x + Math.sin(angle) * back,
        z + Math.cos(angle) * back,
        w,
        wall ? d : d * (shop ? 0.72 : 0.87),
        angle,
        y,
      )
      if (!wall) p.stats.houses++
    }
    if (this.g) {
      const g = this.g
      // The green channel contains a ground shadow envelope projected
      // away from the afternoon sun. It bridges the live shadow range.
      const dim = tree ? '#46bf00ab' : wall ? '#99d300b5' : '#bddd00d8'
      const k = tree ? 0.74 : wall ? 0.52 : 1
      const r = tree ? 0.721 : 1
      g.fillStyle = dim
      g.fillRect(
        x - u * r + h * 1.712 * k,
        z - v * r + h * 1.367 * k,
        2 * u * r + 0.68,
        2 * v * r + 0.68,
      )
      if (!tree) {
        g.fillStyle = wall ? '#a2ae009e' : '#c0b500c5'
        g.fillRect(
          x - u + h * 0.78 * k - 0.58,
          z - v + h * 0.59 * k - 0.39,
          2 * u + 1,
          2 * v + 1.51,
        )
      }
      g.fillStyle = tree ? '#54800088' : wall ? '#a5680087' : '#c29300bd'
      g.fillRect(x - u - 0.87, z - v - 0.87, 2 * u + 1.74, 2 * v + 1.74)
    }
  }
  finish() {
    if (!this.g) return
    const near = coating(this.p),
      far = coating(this.p, true)
    this.mats.push(near, far)
    for (const [type, items] of this.objects) {
      const local: Bin[] = []
      const add = (shape: T.BufferGeometry, dims: number[], material: T.Material) => {
        const bin = { shape, dims, material, items: [] }
        local.push(bin)
        this.bins.push(bin)
      }
      const tree = type === 'trees' ? scholarTree() : undefined
      for (const lod of [0, 1, 2] as const) {
        if (type === 'trees') {
          add(
            lod === 0 ? tree!.leaves : lod === 1 ? this.p.shapes.leaves : this.p.shapes.remote,
            [1, 1, 1],
            this.p.materials.leaves,
          )
        } else add(building(this.p, type, lod), dims[type], lod === 2 ? far : near)
      }
      if (type === 'trees') {
        add(tree!.branches, [7, 10, 7], near)
        add(stems(), [7, 10, 7], far)
      }
      this.decks.push({ bins: local, type, items })
      this.p.stats.instances += items.length
    }
    this.g = undefined
    this.p.extensions.push(this)
  }
  update(camera: T.Camera) {
    const pos = camera.position
    const alt = Math.max(0, pos.y - this.p.ground.elevation(pos.x, pos.z))
    if (this.last.distanceToSquared(pos) < Math.max(11, alt * 0.21) ** 2) return
    this.last.copy(pos)
    const far = alt > 1490 ? Infinity : Math.min(11500, 2270 + alt * 8.1)

    const nearD = (this.low ? 48 : 71) ** 2,
      midD = (this.low ? 198 : 298) ** 2
    for (const { bins, type, items } of this.decks) {
      const nature = type === 'trees'
      for (const bin of bins) bin.items.length = 0
      const radius = far * far
      for (let j = 0; j < items.length; j++) {
        const it = items[j]
        const ds = (it.x - pos.x) ** 2 + (it.y - pos.y) ** 2 + (it.z - pos.z) ** 2
        if (ds > radius) continue
        const level = ds < nearD ? 0 : ds < midD ? 1 : 2
        bins[level].items.push(it)
        if (nature) bins[level === 0 ? 3 : 4].items.push(it)
      }
      for (let i = 0; i < bins.length; i++) this.write(bins[i], i, nature)
    }
  }
  private write(bin: Bin, idx: number, tree: boolean) {
    const {
      items,
      shape,
      material,
      dims: [w, h, d],
    } = bin
    const leaves = tree && idx < 3
    const count = items.length
    let mesh = bin.mesh
    if (!count) {
      if (mesh) mesh.visible = false
      return
    }
    if (!mesh || mesh.instanceMatrix.count < count) {
      if (mesh) {
        mesh.removeFromParent()
        mesh.dispose()
      }
      const room = Math.max(32, Math.ceil(count * 1.24))
      mesh = bin.mesh = new T.InstancedMesh(shape, material, room)
      mesh.name = tree ? (leaves ? '槐冠' + idx : '槐干' + idx) : '坊屋' + idx
      mesh.frustumCulled = false
      mesh.instanceColor = new T.InstancedBufferAttribute(new Float32Array(3 * room), 3)
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
      mesh.instanceColor.setUsage(T.DynamicDrawUsage)
      mesh.castShadow = idx === 0 || idx === 3 || idx === 1
      mesh.receiveShadow = idx !== 2
      this.p.infillGroup.add(mesh)
    }
    const mm = mesh.instanceMatrix,
      color = mesh.instanceColor!,
      a = mm.array,
      colors = color.array
    mesh.visible = true
    mesh.count = count
    for (let j = 0; j < count; j++) {
      const q = items[j],
        k = j * 16,
        t = j * 3
      const sw = q.w / w,
        sy = q.h / h,
        sd = q.d / d
      const cs = Math.cos(q.a),
        sn = Math.sin(q.a)
      a[k] = cs * sw
      a[k + 2] = -sn * sw
      a[k + 5] = leaves ? sy * (idx === 0 ? 0.629 : 0.64) : sy
      a[k + 8] = sn * sd
      a[k + 10] = cs * sd
      a[k + 12] = q.x
      a[k + 13] = q.y + (leaves ? q.h * 0.725 : 0)
      a[k + 14] = q.z
      a[k + 15] = 1
      const f = q.shade
      if (leaves) {
        const bark = 0.52 + 0.93 * f,
          fall = f > 0.892 ? (f - 0.892) / 0.108 : 0
        colors[t] = bark * (0.137 + fall * 0.316)
        colors[t + 1] = bark * (0.201 + fall * 0.018)
        colors[t + 2] = bark * 0.049
      } else {
        const brightness = 0.64 + 0.64 * f
        colors[t] = brightness
        colors[t + 1] = brightness * (0.95 + 0.085 * Math.sin(q.x))
        colors[t + 2] = brightness * (0.9 + 0.19 * Math.sin(q.z * 0.81))
      }
    }
    mm.clearUpdateRanges()
    color.clearUpdateRanges()
    mm.addUpdateRange(0, count * 16)
    color.addUpdateRange(0, count * 3)
    mm.needsUpdate = color.needsUpdate = true
  }
  dispose() {
    for (const b of this.bins) {
      if (b.shape !== this.p.shapes.leaves && b.shape !== this.p.shapes.remote) b.shape.dispose()
    }
    this.mats.forEach((m) => m.dispose())
    this.bins = []
    this.decks = []
    this.objects.clear()
  }
}
