import { Lanterns } from './lanterns'
import { wearMap } from './land'
import { Skyline } from './skyline'
import { roofFinish, cityTile } from './craft'
import * as T from 'three'
import type { City, Point } from '../types'
import type { Shape } from './geometry'
import { makeShapes, randomSource } from './geometry'
import { Ground } from './plan'
import { themes, type Palette } from './palette'

type Stamp = { m: T.Matrix4; c: T.Color }
type Batch = { infill: boolean; shape: Shape; mat: Finish; tier: number; stamps: Stamp[] }
import { paint, finishes, lightState, type Textures, type Uniforms, type Finish } from './surfaces'
export { lightState, type Uniforms }
type Transform = { x: number; y: number; z: number; a: number; s: number }
export type LOD = { mesh: T.InstancedMesh; limit: number }
type Extension = { update?: (camera: T.Camera) => void; dispose: () => void }
export class Pen {
  extensions: Extension[] = []
  group = new T.Group()
  infillGroup = new T.Group()
  infill = false
  lod: LOD[] = []
  private clusters: T.InstancedMesh[] = []
  private wear?: T.DataTexture
  ground: Ground
  skyline: Skyline
  lanterns = new Lanterns()
  palette: Palette
  rng: () => number
  shapes = makeShapes()
  materials: Record<Finish, T.Material>
  batches = new Map<string, Batch>()
  base: Transform = { x: 0, y: 0, z: 0, a: 0, s: 1 }
  tier = 0
  owners = new Map<number, string>()
  site = ''
  current = 0
  siteOf = new Map<T.Object3D, Map<number, string>>()
  stats = { houses: 0, trees: 0, instances: 0 }
  constructor(
    public city: City,
    public uniforms: Uniforms,
    public textures?: Textures,
  ) {
    this.ground = new Ground(city)
    this.skyline = new Skyline(this.ground)
    if (textures && !city.extent) this.wear = wearMap(this.ground)
    this.palette = themes[city.theme]
    this.rng = randomSource(city.seed)
    this.materials = Object.fromEntries(
      finishes.map((m) => [m, paint(m, uniforms, textures, this.wear)]),
    ) as Record<Finish, T.Material>
  }
  rand(a = 0, b = 1) {
    return a + (b - a) * this.rng()
  }
  pick<T>(a: T[]) {
    return a[Math.floor(this.rng() * a.length)]
  }
  world(x: number, y: number, z: number): [number, number, number] {
    const b = this.base,
      c = Math.cos(b.a),
      s = Math.sin(b.a)
    return [b.x + (c * x + s * z) * b.s, b.y + y * b.s, b.z + (c * z - s * x) * b.s]
  }
  at(x: number, y: number, z: number, a: number, s: number, fn: () => void) {
    const old = this.base,
      [X, Y, Z] = this.world(x, y, z)
    this.base = { x: X, y: Y, z: Z, a: old.a + a, s: old.s * s }
    fn()
    this.base = old
  }
  detail(tier: number, fn: () => void) {
    const t = this.tier
    this.tier = tier
    fn()
    this.tier = t
  }
  random(seed: number, fn: () => void) {
    const r = this.rng
    this.rng = randomSource(seed)
    fn()
    this.rng = r
  }
  block(x: number, z: number, w: number, d: number, yaw = 0) {
    const [X, , Z] = this.world(x, 0, z),
      s = this.base.s
    this.ground.collision(X, Z, w * s, d * s, this.base.a + yaw, this.base.y)
  }
  terrace(w: number, d: number, h: number, round: boolean | 'octagon' = false) {
    const { x, y, z, s, a } = this.base
    this.ground.terraces.push({ x, z, angle: a, width: w * s, len: d * s, top: y + h * s, round })
  }
  add(
    shape: Shape,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: string,
    angle = 0,
    mat: Finish = 'clay',
    rx = 0,
    rz = 0,
  ) {
    const [X, Y, Z] = this.world(x, y, z),
      s = this.base.s
    const m = new T.Matrix4()
      .makeRotationFromEuler(new T.Euler(rx, angle + this.base.a, rz, 'YXZ'))
      .scale(new T.Vector3(w * s, h * s, d * s))
      .setPosition(X, Y, Z)
    if (mat === 'tile') {
      if (color === this.palette.roof) color = cityTile(this.city, this.site)
      mat = roofFinish(this.city, this.site, color)
    }
    if (mat === 'clay') {
      if (shape === 'trunk') mat = 'bark'
      else if (color === this.palette.wall) mat = this.city.theme === 'capital' ? 'clay' : 'rammed'
      else if (color === this.palette.stone) mat = 'rock'
      else if (color === this.palette.wood) mat = 'timber'
      else if ([this.palette.red, this.palette.beam, this.palette.gold].includes(color))
        mat = 'lacquer'
    }
    this.stamp(shape, mat, color, m, X, Z)
  }
  private stamp(shape: Shape, mat: Finish, color: string, m: T.Matrix4, x: number, z: number) {
    if (mat === 'lantern' || mat === 'window' || mat === 'lattice')
      this.lanterns.record(m, mat, this.infill)
    if (!this.tier && mat !== 'shadow')
      this.skyline.record(
        m,
        ['tile', 'glaze', 'rim', 'darkRim'].includes(mat),
        ['leaves', 'needles', 'trails'].includes(mat),
      )
    const tier = this.tier
    // Partition the expensive, widely scattered batches so each frustum can
    // reject entire neighbourhoods, including in the water reflection.
    const cell = this.city.extent
      ? tier === 2
        ? 80
        : 228
      : shape === 'leaves' || shape === 'trunk'
        ? 132
        : tier
          ? 180
          : 0
    const tile = cell ? Math.floor(x / cell + 0.5) + ':' + Math.floor(z / cell + 0.5) : 'all'
    const key = (this.infill ? 'infill:' : '') + shape + mat + tier + tile
    if (!this.batches.has(key))
      this.batches.set(key, { infill: this.infill, shape, mat, tier, stamps: [] })
    const stamp = { m, c: new T.Color(color) } as Stamp & { id?: string }
    if (this.site) stamp.id = this.site
    this.batches.get(key)!.stamps.push(stamp)
    this.stats.instances++
  }
  box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: string,
    angle = 0,
    mat: Finish = 'clay',
  ) {
    this.add('cube', x, y, z, w, h, d, color, angle, mat)
  }
  post(x: number, y: number, z: number, w: number, h: number, color: string) {
    this.add('pole', x, y, z, w, h, w, color)
  }
  line(
    a: [number, number, number],
    b: [number, number, number],
    r: number,
    color: string,
    shape: Shape = 'cube',
  ) {
    const one = new T.Vector3(...this.world(...a)),
      two = new T.Vector3(...this.world(...b))
    const dir = two.clone().sub(one),
      len = dir.length()
    if (len < 0.0001) return
    const mid = one.lerp(two, 0.5),
      w = r * this.base.s
    const m = new T.Matrix4().compose(
      mid,
      new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), dir.normalize()),
      new T.Vector3(w, len + 0.015, w),
    )
    this.stamp(
      shape,
      shape === 'trunk'
        ? 'bark'
        : color === this.palette.stone
          ? 'rock'
          : color === this.palette.wood
            ? 'timber'
            : 'clay',
      color,
      m,
      mid.x,
      mid.z,
    )
  }
  shadow(x: number, z: number, w: number, d: number, y = 0.145) {
    this.add('cube', x, y, z, w, 0.001, d, '#382512', 0, 'shadow')
  }
  finish() {
    this.group.add(this.infillGroup)
    for (const { infill, shape, mat, tier, stamps } of this.batches.values()) {
      const mesh = new T.InstancedMesh(this.shapes[shape], this.materials[mat], stamps.length)
      const ids = new Map<number, string>()
      for (let i = 0; i < stamps.length; i++) {
        mesh.setMatrixAt(i, stamps[i].m)
        mesh.setColorAt(i, stamps[i].c)
        const owner = (stamps[i] as Stamp & { id?: string }).id
        if (owner) ids.set(i, owner)
      }
      if (ids.size) this.siteOf.set(mesh, ids)
      mesh.castShadow = mat !== 'shadow' && mat !== 'dust' && tier < 2
      mesh.receiveShadow = mat !== 'shadow'
      mesh.computeBoundingSphere()
      const parent = infill ? this.infillGroup : this.group
      parent.add(mesh)
      if (shape === 'leaves' && !tier) this.clusters.push(mesh)
      if (tier > 0) this.lod.push({ mesh, limit: tier === 1 ? 216 : 86 })
    }
    this.batches.clear()
  }
  showNearby(camera: T.Camera) {
    for (const layer of this.extensions) layer.update?.(camera)
    for (const mesh of this.clusters) {
      const s = mesh.boundingSphere!
      const near = s.center.distanceTo(camera.position) - s.radius < 158
      mesh.geometry = near ? this.shapes.leaves : this.shapes.remote
    }
    for (const { mesh, limit } of this.lod) {
      const s = mesh.boundingSphere!
      mesh.visible = s.center.distanceTo(camera.position) < s.radius + limit
    }
  }
  dispose() {
    for (const layer of this.extensions) layer.dispose()
    this.extensions.length = 0
    this.group.traverse((m) => {
      if (m instanceof T.InstancedMesh) m.dispose()
    })
    for (const g of Object.values(this.shapes)) g.dispose()
    for (const m of Object.values(this.materials)) m.dispose()
    this.lanterns.dispose()
    this.wear?.dispose()
    this.group.clear()
  }
}
export const pt = (x: number, z: number): Point => [x, z]
