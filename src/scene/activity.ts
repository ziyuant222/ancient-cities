import * as T from 'three'
import type { Route } from '../types'
import type { Pen } from './pen'
import { randomSource } from './geometry'

const tau = 2 * Math.PI
const hair = '#2b2323',
  boot = '#41322f',
  straw = '#d5a55c',
  skin = '#d99a71',
  cream = '#f6e2b6',
  timber = '#6a3826'
const fabric = [
  '#584164',
  '#b64429',
  '#224859',
  '#82a08a',
  '#a85a38',
  '#c06a4f',
  '#4b626a',
  '#c78f43',
  '#596d5a',
  '#455680',
  '#e4bb8e',
]
const trim = ['#eac588', '#9a4935', '#e2aa52', '#7b8565', '#eed6b8', '#c9ba86', '#cc6c46']
const sides = [-1, 1]

// A closed path with round ends lets people pass one another and turn without reversing in place.
export function track(route: Route, t: number) {
  const [x, z] = route.from,
    dx = route.to[0] - x,
    dz = route.to[1] - z
  const angle = Math.atan2(dx, dz),
    len = Math.hypot(dx, dz),
    c = dz / len,
    s = dx / len
  const radius = route.kind === 'walk' ? 0.76 : route.kind === 'skiff' ? 3.2 : 4
  if (route.kind === 'attendants') return { x: x + dx * t, z: z + dz * t, yaw: angle + Math.PI }
  const arc = radius * Math.PI
  const distance = (t % 1) * (2 * len + 2 * arc)
  let across = radius,
    along = distance,
    turn = 0
  if (distance > 2 * len + arc) {
    turn = (distance - 2 * len - arc) / radius + Math.PI
    across = radius * Math.cos(turn)
    along = radius * Math.sin(turn)
  } else if (distance > len + arc) {
    turn = Math.PI
    across = -radius
    along = 2 * len + arc - distance
  } else if (distance > len) {
    turn = (distance - len) / radius
    across = radius * Math.cos(turn)
    along = len + radius * Math.sin(turn)
  }
  return { x: x + c * across + s * along, z: z - s * across + c * along, yaw: angle - turn }
}

// Swept timber hull. The sheer rises and the cross-section narrows toward both ends.
function boatHull() {
  const p: number[] = [],
    index: number[] = []
  for (let j = 0; j <= 16; j++) {
    const v = j / 8 - 1
    const w = 1.48 * (1 - 0.91 * v * v * v * v),
      h = 0.69 + 0.7 * Math.pow(v, 4)
    for (const [u, y] of [
      [-1, h],
      [-0.59, -0.31],
      [0.59, -0.31],
      [1, h],
    ])
      p.push(u * w, y, v * 6.5)
    if (j)
      for (let k = 0; k < 4; k++) {
        const i = (j - 1) * 4 + k,
          a = (j - 1) * 4 + ((k + 1) % 4)
        index.push(i, a, a + 4, i, a + 4, i + 4)
      }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  geo.setIndex(index)
  geo.computeVertexNormals()
  return geo
}

type Actor = { route: Route; phase: number; speed: number; kind: number; k: number }
const colors = new Map<string, T.Color>()
function color(c: string) {
  if (!colors.has(c)) colors.set(c, new T.Color(c))
  return colors.get(c)!
}

/** Dynamic batches share the city's geometries. No object per passer-by, no per-frame scene rebuild. */
export class Activity {
  group = new T.Group()
  private actors: Actor[] = []
  private body = new T.Object3D()
  private local = new T.Object3D()
  private world = new T.Matrix4()
  private materials = {
    matte: new T.MeshLambertMaterial({ side: T.DoubleSide, flatShading: true }),
    glow: new T.MeshBasicMaterial({ color: 0xffd9a5 }),
    shadow: new T.MeshBasicMaterial({ transparent: true, depthWrite: false, opacity: 0.21 }),
    foam: new T.MeshBasicMaterial({ transparent: true, depthWrite: false, opacity: 0.45 }),
  }
  private hull = boatHull()
  private batches: Record<string, T.InstancedMesh> = {}
  private time = -Infinity
  constructor(private pen: Pen) {
    const random = randomSource(pen.city.seed + 77)
    const routes = pen.ground.plan.routes ?? []
    for (const route of routes) {
      const n = route.count,
        offset = random(),
        guard = route.kind === 'attendants'
      const speed = route.kind === 'walk' ? 1.46 : route.kind === 'skiff' ? 1.83 : 2.16
      const len = Math.hypot(route.to[0] - route.from[0], route.to[1] - route.from[1])
      const path =
        2 * (len + Math.PI * (route.kind === 'walk' ? 0.76 : route.kind === 'skiff' ? 3.2 : 4))
      for (let i = 0; i < n; i++) {
        this.actors.push({
          route,
          phase: guard ? (i + 0.5) / n : ((i + random() * 0.31) / n + offset) % 1,
          speed: guard ? 0 : speed / path,
          kind: guard ? 1 : Math.floor(random() * 33),
          k: guard ? 1.05 : 0.88 + random() * 0.2,
        })
      }
    }
    const people = this.actors.filter(
      (a) => a.route.kind === 'walk' || a.route.kind === 'attendants',
    ).length
    const boats = this.actors.length - people
    const reserve = (
      name: string,
      shape: T.BufferGeometry,
      n: number,
      material: T.Material = this.materials.matte,
    ) => {
      if (n <= 0) return
      const mesh = new T.InstancedMesh(shape, material, n)
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
      mesh.frustumCulled = false
      mesh.receiveShadow = true
      mesh.count = 0
      this.group.add(mesh)
      this.batches[name] = mesh
    }
    const g = pen.shapes
    reserve('block', g.cube, people * 16 + boats * 70)
    reserve('round', g.pole, people * 5 + boats * 6)
    reserve('robe', g.trunk, people * 4 + boats * 2)
    reserve('head', g.crown, people * 9 + boats * 4)
    reserve('hat', g.spire, people + boats)
    reserve('hull', this.hull, boats)
    reserve('lamp', g.leaf, boats * 2, this.materials.glow)
    reserve('shadow', g.pole, people, this.materials.shadow)
    reserve('trail', g.leaf, boats * 6, this.materials.foam)
    reserve('bird', g.leaf, 70)
  }
  private base(x: number, y: number, z: number, yaw: number, k: number, roll = 0) {
    const b = this.body
    b.position.set(x, y, z)
    b.rotation.set(0, yaw, roll, 'YXZ')
    b.scale.setScalar(k)
    b.updateMatrix()
  }
  private part(
    name: string,
    c: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    rx = 0,
    ry = 0,
    rz = 0,
  ) {
    const batch = this.batches[name],
      m = this.local
    m.position.set(x, y, z)
    m.scale.set(w, h, d)
    m.rotation.set(rx, ry, rz, 'YXZ')
    m.updateMatrix()
    this.world.multiplyMatrices(this.body.matrix, m.matrix)
    batch.setMatrixAt(batch.count, this.world)
    batch.setColorAt(batch.count, color(c))
    batch.count++
  }
  private walker(a: Actor, t: number, near: boolean) {
    const guard = a.route.kind === 'attendants',
      n = a.kind
    const coat = guard ? '#a52e1c' : fabric[n % fabric.length]
    const edging = guard ? '#f1b44c' : trim[n % trim.length]
    const stride = guard ? 0 : Math.sin(t * 5.56 + a.phase * 87),
      rise = 0.047 * Math.abs(stride)
    const female = !guard && n % 4 === 1
    const upper = female ? edging : coat
    this.part('shadow', '#30211a', 0.13, 0.061, -0.12, 0.83, 0.009, 0.98)
    this.part('robe', coat, 0, 0.68 + rise, 0, 0.68, 0.83, 0.56, stride * 0.075)
    this.part(
      'robe',
      upper,
      0,
      1.21 + rise,
      0,
      0.6,
      0.63,
      0.42,
      0,
      0,
      Math.sin(t * 3 + a.phase * 30) * 0.024,
    )
    this.part('round', guard ? '#51291f' : edging, 0, 1 + rise, 0, 0.574, 0.119, 0.42)
    this.part('head', skin, 0, 1.68 + rise, 0.036, 0.41, 0.47, 0.37)
    this.part('head', hair, 0, 1.797 + rise, -0.027, 0.488, 0.39, 0.45)
    if (guard || n % 6 === 0) {
      this.part('round', hair, 0, 1.95 + rise, -0.01, 0.415, 0.26, 0.406)
      this.part('block', hair, 0, 1.96 + rise, -0.129, 0.86, 0.049, 0.106)
      this.part('round', edging, 0, 1.88 + rise, 0.01, 0.438, 0.055, 0.433)
    } else if (n % 3 === 0) this.part('hat', straw, 0, 2.015 + rise, 0, 0.985, 0.285, 0.985)
    else this.part('head', hair, 0, 1.982 + rise, -0.12, 0.23, 0.226, 0.28)
    if (near) {
      for (const s of sides) {
        this.part('head', hair, s * 0.075, 1.683 + rise, 0.216, 0.039, 0.048, 0.028)
        this.part(
          'block',
          hair,
          s * 0.074,
          1.738 + rise,
          0.205,
          0.065,
          0.015,
          0.021,
          0,
          0,
          s * 0.089,
        )
      }
      this.part('block', '#9b5340', 0, 1.575 + rise, 0.188, 0.074, 0.021, 0.028)
      this.part('block', cream, 0, 1.389 + rise, 0.173, 0.064, 0.281, 0.045, 0, 0, -0.56)
      this.part('block', cream, 0.129, 1.433 + rise, 0.162, 0.065, 0.208, 0.048, 0, 0, 0.57)
      if (female)
        this.part('block', edging, 0, 1.951 + rise, -0.124, 0.54, 0.044, 0.092, 0, 0, 0.285)
    }
    for (const side of sides) {
      const step = side * stride
      const foot =
        0.092 + Math.max(0, side * Math.cos(t * 5.56 + a.phase * 87) * 0.083) * (guard ? 0 : 1)
      this.part(
        'block',
        boot,
        side * 0.122,
        foot,
        0.212 * step + 0.045,
        0.174,
        0.153,
        0.342,
        -step * 0.19,
      )
      this.part(
        'block',
        boot,
        side * 0.122,
        0.27 + foot,
        0.108 * step,
        0.142,
        0.42,
        0.157,
        -step * 0.51,
      )
      this.part(
        'robe',
        upper,
        0.297 * side,
        1.153 + rise,
        guard ? 0.111 : -step * 0.159,
        0.285,
        0.586,
        0.314,
        guard ? -0.45 : step * 0.397,
        0,
        0.173 * side,
      )
      if (near)
        this.part(
          'head',
          skin,
          0.316 * side,
          0.876 + rise,
          guard ? 0.26 : -step * 0.267 + 0.048,
          0.152,
          0.185,
          0.167,
        )
    }
    if (guard) {
      this.part('block', timber, 0.389, 1.449, 0.232, 0.063, 2.85, 0.063)
      this.part('head', '#b4a58c', 0.389, 3, 0.232, 0.135, 0.456, 0.166)
      this.part('robe', '#b73222', 0.389, 2.66, 0.232, 0.199, 0.436, 0.167)
    } else if (n % 5 === 2 && near) {
      this.part('round', straw, 0, 1.037 + rise, -0.351, 0.56, 0.59, 0.4)
      this.part('round', timber, 0, 1.307 + rise, -0.351, 0.57, 0.05, 0.411)
    }
  }
  private boat(a: Actor, t: number) {
    const sail = a.route.kind === 'sail'
    const ripple = Math.sin(t * 2.31 + a.phase * 21)
    const fabric = sail ? '#e2b56f' : a.kind % 3 ? '#604232' : '#884733'
    this.part('hull', timber, 0, 0, 0, 1, 1, 1)
    this.part('block', '#ae7145', 0, 0.743, 0, 2.42, 0.131, 9.5)
    for (const side of sides) {
      this.part('block', '#a75629', side * 1.31, 0.88, 0, 0.14, 0.28, 8.9)
      this.part('block', '#d6994a', side * 1.302, 1.045, 0, 0.176, 0.088, 8.88)
      for (const end of sides) {
        this.part(
          'block',
          '#a36132',
          side * 0.789,
          1.12,
          end * 5.37,
          0.165,
          0.256,
          2.45,
          -0.24 * end,
          -side * 0.45 * end,
        )
        this.part(
          'block',
          '#c68b4a',
          side * 0.789,
          1.25,
          end * 5.37,
          0.178,
          0.07,
          2.48,
          -0.24 * end,
          -side * 0.45 * end,
        )
      }
      for (let j = 0; j < 3; j++) {
        const s = 1 + j * 0.48 + ripple * 0.091
        this.part(
          'trail',
          '#d4ebe2',
          side * (1.4 + j * 0.65),
          0.045,
          -1.9 - j * 3.12,
          0.17 * s,
          0.033,
          5.98,
          0,
          side * -0.25,
        )
      }
    }
    if (sail) {
      // Curved, battened sail, modeled as successive strips of cloth.
      this.part('round', timber, 0, 6.65, 0.4, 0.199, 11.9, 0.199)
      for (let i = 0; i < 8; i++) {
        const u = i / 8,
          w = 6.6 - u * 1.54
        const bend = Math.sin(u * Math.PI) * 0.85
        const next = Math.sin((u + 0.125) * Math.PI) * 0.85
        this.part(
          'block',
          i % 2 ? '#efc483' : '#f3d299',
          -0.5,
          4.02 + i,
          (bend + next) * 0.5 + 0.41,
          w,
          1.09,
          0.113,
          Math.atan(next - bend),
          0.35,
        )
        this.part('block', '#885438', -0.5, 3.51 + i, bend + 0.41, w + 0.18, 0.108, 0.2, 0, 0.35)
      }
      this.part('block', '#c03c1d', 0.424, 12.35, -0.7, 0.084, 0.621, 2.6, 0.063, -0.349)
      for (const s of sides) this.part('block', '#c28d4a', s * 0.47, 1.36, 3, 0.92, 1.11, 1.59)
    }
    // A curved bamboo canopy is assembled over the aft sleeping compartment.
    for (let j = -4; j <= 4; j++) {
      const b = j * 0.325
      this.part(
        'block',
        fabric,
        Math.sin(b) * 1.32,
        1.76 + Math.cos(b) * 1.32,
        -1.297,
        0.493,
        0.152,
        4.66,
        0,
        0,
        -b,
      )
      for (const z of [-3.32, 0.735])
        this.part(
          'block',
          '#d79a5f',
          Math.sin(b) * 1.37,
          1.76 + Math.cos(b) * 1.37,
          z,
          0.495,
          0.167,
          0.105,
          0,
          0,
          -b,
        )
    }
    for (const s of sides) {
      this.part('block', timber, 1.13 * s, 1.397, -1.294, 0.183, 1.289, 4.56)
      this.part('block', timber, s * 1.131, 1.95, 0.98, 0.116, 2.76, 0.114)
      this.part('lamp', '#ff601c', s * 1.134, 2.52, 1.29, 0.469, 0.794, 0.47)
    }
    this.part('robe', a.kind % 2 ? '#2f4a52' : '#844033', -0.34, 1.389, 3.14, 0.686, 1.134, 0.52)
    this.part('head', skin, -0.33, 2.162, 3.14, 0.46, 0.509, 0.452)
    this.part('hat', straw, -0.33, 2.431, 3.14, 0.996, 0.45, 0.996)
    this.part(
      'block',
      timber,
      -1.204,
      1.411,
      2.55,
      0.087,
      4.95,
      0.094,
      0.32 + ripple * 0.37,
      0,
      -0.394,
    )
  }
  private birds(t: number, focusX: number, focusZ: number) {
    for (let i = 0; i < 13; i++) {
      const a = t * 0.055 + i * 0.037 + (i > 7 ? 2.92 : 0),
        r = 129 + Math.cos(i * 3.4) * 8 - i * 2.7
      const x = focusX + Math.cos(a) * r,
        z = focusZ + Math.sin(a) * r
      this.base(
        x,
        49 + i * 0.82 + Math.sin(t * 0.47 + i * 1.3) * 2.33,
        z,
        -a,
        1.19,
        Math.cos(a) * 0.15,
      )
      this.part('bird', '#473c30', 0, 0, 0, 0.23, 0.22, 1.29)
      const flap = Math.sin(t * 5.6 + i * 2) * (0.27 + 0.22 * Math.sin(t * 0.9 + i)) + 0.15
      for (const s of sides) {
        this.part(
          'bird',
          '#463e36',
          0.55 * s,
          0.56 * Math.sin(flap),
          0,
          1.56,
          0.166,
          0.49,
          0,
          0,
          flap * s,
        )
        this.part(
          'bird',
          '#493c33',
          1.385 * s,
          0.95 * Math.sin(flap) - 0.082,
          -0.198,
          1.14,
          0.128,
          0.328,
          0,
          0.36 * s,
          (flap - 0.212) * s,
        )
      }
    }
  }
  private frustum = new T.Frustum()
  private box = new T.Sphere()
  update(t: number, camera: T.Camera, low: boolean, still: boolean) {
    if (!still && t - this.time < (low ? 1 / 26 : 1 / 52)) return
    this.time = t
    this.frustum.setFromProjectionMatrix(
      this.world.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    )
    for (const b of Object.values(this.batches)) b.count = 0
    const clock = still ? 0 : t
    for (const a of this.actors) {
      const { route } = a
      const boat = route.kind === 'skiff' || route.kind === 'sail'
      const { x, z, yaw } = track(route, clock * a.speed + a.phase)
      const y = boat ? 0.155 : this.pen.ground.height(x, z)
      if (y === null || (boat && !this.pen.ground.wet(x, z))) continue
      this.box.radius = boat ? 18 : 4
      this.box.center.set(x, y + 1, z)
      const distSq = camera.position.distanceToSquared(this.box.center)
      if (distSq > (boat ? 590 : low ? 282 : 404) ** 2 || !this.frustum.intersectsSphere(this.box))
        continue
      if (boat) {
        this.base(
          x,
          y + 0.043 * Math.sin(clock * 1.5 + a.phase),
          z,
          yaw,
          a.k * (route.kind === 'sail' ? 1.185 : 0.985),
          0.039 * Math.sin(clock * 1.33 + a.phase * 43),
        )
        this.boat(a, clock)
      } else {
        // Let passing figures step to one side instead of passing through the camera.
        let px = x,
          pz = z
        if (distSq < 20 && route.kind === 'walk') {
          const dx = x - camera.position.x,
            dz = z - camera.position.z
          const push = Math.max(0, 2.28 - Math.hypot(dx, dz) * 0.67)
          const side = (dx * Math.cos(yaw) - dz * Math.sin(yaw) >= 0 ? 1 : -1) * push
          px += side * Math.cos(yaw)
          pz -= side * Math.sin(yaw)
          if (!this.pen.ground.canStep(px, pz, y)) {
            px = x
            pz = z
          }
        }
        this.base(px, this.pen.ground.height(px, pz) ?? y, pz, yaw, a.k)
        this.walker(a, clock, distSq < 95 * 95)
      }
    }
    const [X, Z] = this.pen.city.home
    this.birds(clock, X, Z)
    for (const batch of Object.values(this.batches)) {
      batch.visible = batch.count !== 0
      if (!batch.visible) continue
      batch.instanceMatrix.needsUpdate = true
      batch.instanceColor!.needsUpdate = true
    }
  }
  dispose() {
    for (const mesh of Object.values(this.batches)) mesh.dispose()
    for (const mat of Object.values(this.materials)) mat.dispose()
    this.hull.dispose()
    this.group.clear()
  }
}
