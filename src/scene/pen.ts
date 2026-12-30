import * as T from 'three'
import type { City, Point } from '../types'
import type { Shape } from './geometry'
import { makeShapes, randomSource } from './geometry'
import { Ground } from './plan'
import { themes, type Palette } from './palette'

type Stamp = { m: T.Matrix4; c: T.Color }
type Batch = { infill: boolean; shape: Shape; mat: Finish; tier: number; stamps: Stamp[] }
type Finish = 'clay' | 'tile' | 'lantern' | 'window' | 'dust' | 'stone' | 'shadow'
type Transform = { x: number; y: number; z: number; a: number; s: number }
export type LOD = { mesh: T.InstancedMesh; limit: number }
export const lightState = () => ({ night: { value: 0 }, seconds: { value: 0 } })
export type Uniforms = ReturnType<typeof lightState>
function paint(type: Finish, uniforms: Uniforms) {
  const material = new T.MeshLambertMaterial({ side: type === 'tile' ? T.DoubleSide : T.FrontSide })
  material.customProgramCacheKey = () => type
  if (type === 'shadow') {
    material.transparent = true
    material.opacity = 0.16
    material.depthWrite = false
  }
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uNight = uniforms.night
    shader.vertexShader =
      'varying vec3 vPlace; varying vec2 vPattern;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
    #include <begin_vertex>
    vPlace=(modelMatrix * instanceMatrix * vec4(position,1.)).xyz;
    vPattern=uv;`,
      )
    shader.fragmentShader =
      `
    varying vec3 vPlace; varying vec2 vPattern; uniform float uNight;
    float hash21(vec2 p){ return fract( 52.982 * fract(.06711056*p.x+.00583715*p.y) );}
    float gridline(float a){float w=max(.0001,fwidth(a));return (1.-smoothstep(.02,.02+w,abs(fract(a-.5)-.5)))*(1.-smoothstep(.28,.9,w));}
    ` +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
    #include <color_fragment>
    float grain=hash21(gl_FragCoord.xy)-.5;
    diffuseColor.rgb*=1.+grain*.050;
    ${
      type === 'tile'
        ? `
      float rows=vPattern.x*56.;
      float edge=gridline(rows);
      float ribs=gridline(rows+.40);
      diffuseColor.rgb*=1.+.22*edge-.23*ribs-.1*gridline(vPattern.y*15.)+.08*vPattern.y;
     `
        : ''
    }
    ${
      type === 'dust' || type === 'stone'
        ? `
      vec2 p=vPlace.xz*vec2(.88,1.44);
      p.x+=mod(floor(p.y),2.)*.5;
      float f=max(gridline(p.x),gridline(p.y));
      diffuseColor.rgb*=1.-.18*f+.09*(hash21(floor(p))-.5);
    `
        : ''
    }
    ${type === 'shadow' ? `diffuseColor.a*=1.-smoothstep(.12,.53,length(vPattern-.5));` : ''}
    `,
        )
        .replace(
          '#include <opaque_fragment>',
          `
    ${type === 'lantern' ? 'outgoingLight+=vec3(1.,.24,.018)*(.19+uNight*1.65);' : ''}
    ${type === 'window' ? 'outgoingLight+=vec3(1.,.41,.08)*(.006+uNight*.85);' : ''}
    #include <opaque_fragment>`,
        )
  }
  return material
}
export class Pen {
  group = new T.Group()
  infillGroup = new T.Group()
  infill = false
  lod: LOD[] = []
  ground: Ground
  palette: Palette
  rng: () => number
  shapes = makeShapes()
  materials: Record<Finish, T.MeshLambertMaterial>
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
  ) {
    this.ground = new Ground(city)
    this.palette = themes[city.theme]
    this.rng = randomSource(city.seed)
    this.materials = Object.fromEntries(
      ['clay', 'tile', 'lantern', 'window', 'dust', 'stone', 'shadow'].map((m) => [
        m,
        paint(m as Finish, uniforms),
      ]),
    ) as Record<Finish, T.MeshLambertMaterial>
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
  terrace(w: number, d: number, h: number, round = false) {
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
    this.stamp(shape, mat, color, m, X, Z)
  }
  private stamp(shape: Shape, mat: Finish, color: string, m: T.Matrix4, x: number, z: number) {
    const tier = this.tier,
      tile = tier ? Math.floor((x + 90) / 180) + ':' + Math.floor((z + 90) / 180) : 'all'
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
    this.stamp(shape, 'clay', color, m, mid.x, mid.z)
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
      if (tier > 0) this.lod.push({ mesh, limit: tier === 1 ? 310 : 126 })
    }
    this.batches.clear()
  }
  showNearby(camera: T.Camera) {
    for (const { mesh, limit } of this.lod) {
      const s = mesh.boundingSphere!
      mesh.visible = s.center.distanceTo(camera.position) < s.radius + limit
    }
  }
  dispose() {
    this.group.traverse((m) => {
      if (m instanceof T.InstancedMesh) m.dispose()
    })
    for (const g of Object.values(this.shapes)) g.dispose()
    for (const m of Object.values(this.materials)) m.dispose()
    this.group.clear()
  }
}
export const pt = (x: number, z: number): Point => [x, z]
