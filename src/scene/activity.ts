import { errand, progress, detour, type Crossing, type Errand } from './people/itinerary'
import { yieldToRider } from './tang/passing'
import { Crowd, tailor, type Citizen } from './people/crowd'
import * as T from 'three'
import type { Route } from '../types'
import type { Pen } from './pen'
import { randomSource } from './geometry'
import { paths as streetPaths, pathLength, samplePath, type StreetPath } from './tang/streetlife'

const tau = 2 * Math.PI
const timber = '#6a3826'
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

type Actor = {
  errand?: Errand
  crossing?: Crossing
  route: Route
  phase: number
  speed: number
  kind: number
  k: number
  path?: StreetPath
  pathLength?: number
  mate?: number
  follow?: boolean
}
const stagedRoute: Route = { kind: 'walk', from: [0, 0], to: [0, 0], count: 1 }
const colors = new Map<string, T.Color>()
function color(c: string) {
  if (!colors.has(c)) colors.set(c, new T.Color(c))
  return colors.get(c)!
}

/** Dynamic batches share the city's geometries. No object per passer-by, no per-frame scene rebuild. */
export class Activity {
  group = new T.Group()
  private actors: Actor[] = []
  private crowd?: Crowd
  private citizens: Citizen[] = []
  private body = new T.Object3D()
  private local = new T.Object3D()
  private world = new T.Matrix4()
  private materials = {
    matte: new T.MeshLambertMaterial({ side: T.DoubleSide }),
    glow: new T.MeshBasicMaterial({ color: 0xffd9a5 }),
    foam: new T.MeshBasicMaterial({ transparent: true, depthWrite: false, opacity: 0.45 }),
  }
  private hull = boatHull()
  private batches: Record<string, T.InstancedMesh> = {}
  private time = -Infinity
  private lastEye = new T.Vector3()
  private offsets = new Float32Array(0)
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
    // Staged street circulation uses its own seeded stream and is appended
    // after every plan route, so the original routes keep their phases.
    const pathStart = this.actors.length
    if (pen.city.id === 'changan') {
      const staged = randomSource(pen.city.seed + 451)
      for (const path of streetPaths) {
        const len = pathLength(path),
          base = this.actors.length,
          groups = Math.max(1, Math.floor(path.count / path.groups))
        for (let i = 0; i < path.count; i++) {
          const slot = i % path.groups,
            pair = Math.floor(i / path.groups)
          this.actors.push({
            route: stagedRoute,
            phase: (pair / groups + (slot * 1.02) / len + (staged() * 0.12) / groups) % 1,
            speed: 1.46 / len,
            kind: Math.floor(staged() * 33),
            k: 0.88 + staged() * 0.2,
            path,
            pathLength: len,
          })
        }
        for (let i = 0; i < path.count; i += path.groups) {
          const lead = base + i
          this.actors[lead].mate = lead + 1
          for (let j = 1; j < path.groups; j++) {
            this.actors[base + i + j].mate = lead
            this.actors[base + i + j].follow = true
          }
        }
      }
    }
    if (pen.textures) {
      this.offsets = new Float32Array(this.actors.length)
      this.crowd = new Crowd(pen, this.group, this.actors.length)
      this.citizens = this.actors.map((a, i) =>
        tailor(12317 * i + a.kind * 191, a.route.kind === 'attendants', a.k),
      )
      // Small groups share a destination and pace, with staggered steps.
      // Preserve the total headcount and the contributor's actual path.
      for (let i = 0; i < this.actors.length; i++) {
        const a = this.actors[i]
        if (a.route.kind !== 'walk' || a.path) continue
        const b = this.actors[i + 1],
          person = this.citizens[i]
        const companion = i % 6 === 2 && b?.route === a.route ? this.citizens[i + 1] : undefined
        const plan = errand(person, 1.46 / a.speed, a.phase, companion)
        plan.origin -= progress({ ...plan, side: 0 }, 0).metres / plan.path
        person.speed = plan.speed
        a.errand = plan
        if (companion) {
          b.errand = {
            ...plan,
            origin: plan.origin - 0.797 / plan.path,
            side: -plan.side,
            companion: person,
          }
          companion.speed = plan.speed
          i++
        }
      }
      if (pen.city.id === 'changan') {
        let start = pathStart
        for (const path of streetPaths) {
          for (let i = 0; i < path.count; i += path.groups) {
            const lead = this.actors[start + i],
              person = this.citizens[start + i]
            const companion = path.groups > 1 ? this.citizens[start + i + 1] : undefined
            const plan = errand(person, lead.pathLength!, lead.phase, companion)
            plan.origin -= progress({ ...plan, side: 0 }, 0).metres / plan.path
            person.speed = plan.speed
            lead.errand = plan
            for (let j = 1; j < path.groups; j++) {
              const idx = start + i + j,
                other = this.actors[idx],
                mate = this.citizens[idx]
              other.errand = {
                ...plan,
                origin: plan.origin - 0.797 / plan.path,
                side: j % 2 ? -plan.side : plan.side,
                companion: person,
              }
              mate.speed = plan.speed
            }
          }
          start += path.count
        }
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
      mesh.castShadow = false
      mesh.count = 0
      this.group.add(mesh)
      this.batches[name] = mesh
    }
    const g = pen.shapes
    reserve('block', g.cube, boats * 70)
    reserve('round', g.pole, boats * 6)
    reserve('hull', this.hull, boats)
    reserve('lamp', g.leaf, boats * 2, this.materials.glow)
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
  set riding(active: boolean) {
    if (this.crowd) this.crowd.street.riding = active
  }
  get speaking() {
    return this.group.visible ? this.crowd?.street.speaking : undefined
  }
  // In reduced motion mode the renderer may not run for many seconds.
  // Keep an independent, opt-in audio clock over the last fixed tableau.
  private stillAudio = false
  narrate(now: number, camera: T.Camera, enabled: boolean) {
    if (!enabled || !this.group.visible || !this.crowd) {
      this.stillAudio = false
      return
    }
    if (!this.stillAudio) this.crowd.street.reset(now)
    this.stillAudio = true
    return this.crowd.narrate(now, camera)
  }
  cue(id: string, start: number, duration = Infinity) {
    this.stillAudio = false
    for (const a of this.actors) a.crossing = undefined
    this.time = -Infinity
    if (id === 'street') this.crowd?.caravan?.crossStreet()
    if (id === 'horses' && this.crowd?.riders) start = this.crowd.riders.timeAtBridge()
    this.crowd?.street.reset(start, duration)
    return start
  }
  private frustum = new T.Frustum()
  private box = new T.Sphere()
  update(t: number, camera: T.Camera, low: boolean, still: boolean) {
    if (
      !still &&
      t >= this.time &&
      t - this.time < (low ? 1 / 26 : 1 / 52) &&
      camera.position.distanceToSquared(this.lastEye) < 1.21
    )
      return
    const dt = t - this.time
    const continuous =
      dt > 0 && dt < 0.284 && camera.position.distanceToSquared(this.lastEye) < (dt * 21.31) ** 2
    const vx = continuous ? (camera.position.x - this.lastEye.x) / dt : 0
    const vz = continuous ? (camera.position.z - this.lastEye.z) / dt : 0
    if (!continuous) this.offsets.fill(0)
    this.lastEye.copy(camera.position)
    this.time = t
    this.materials.foam.opacity = 0.34 - 0.232 * this.pen.uniforms.night.value
    this.frustum.setFromProjectionMatrix(
      this.world.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    )
    for (const b of Object.values(this.batches)) b.count = 0
    const clock = t
    this.crowd?.begin(clock, camera, low, this.frustum)
    const traffic = [
      ...(this.crowd?.caravan?.traffic ?? []),
      ...(this.crowd?.riders?.traffic ?? []),
    ]
    for (const [index, a] of this.actors.entries()) {
      const { route } = a
      const boat = route.kind === 'skiff' || route.kind === 'sail'
      const plan = a.errand
      const motion = plan && progress(plan, clock - (a.crossing?.lost ?? 0))
      const u = motion ? plan!.origin + motion.metres / plan!.path : clock * a.speed + a.phase
      const { x, z, yaw } = a.path
        ? samplePath(a.path, (u - Math.floor(u)) * a.pathLength!)
        : track(route, u - Math.floor(u))
      // Do the cheap plan-distance check before querying distant bridges.
      const limit = boat ? 590 : low ? 282 : 404
      if (Math.abs(x - camera.position.x) > limit || Math.abs(z - camera.position.z) > limit)
        continue
      const y = boat ? 0.155 : this.pen.ground.height(x, z)
      if (y === null || (boat && !this.pen.ground.wet(x, z))) continue
      this.box.radius = boat ? 18 : 4
      this.box.center.set(x, y + 1, z)
      const distSq = camera.position.distanceToSquared(this.box.center)
      if (distSq > limit ** 2 || (distSq > 17 ** 2 && !this.frustum.intersectsSphere(this.box)))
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
        this.crowd?.boatman(this.citizens[index], this.body.matrix, distSq, a.phase * 21)
      } else {
        // Let passing figures step to one side instead of passing through the camera.
        let px = x,
          pz = z
        let heading = yaw
        if (this.crowd && plan?.side) {
          const across = plan.side * (1 + 0.37 * (motion?.abreast ?? 0))
          const ax = px + across * Math.cos(yaw),
            az = pz - across * Math.sin(yaw)
          if (this.pen.ground.canStep(ax, az, y)) {
            px = ax
            pz = az
          }
        }
        if (this.crowd && route.kind === 'walk') {
          if (distSq < 24 ** 2 && Math.abs(y - camera.position.y) < 3.25) {
            const prev = this.offsets[index]
            const avoid = yieldToRider(
              px - camera.position.x,
              pz - camera.position.z,
              yaw,
              vx,
              vz,
              prev,
              continuous ? dt : 0,
              motion?.speed,
            )
            const ax = px + avoid * Math.cos(yaw),
              az = pz - avoid * Math.sin(yaw)
            if (this.pen.ground.canStep(ax, az, y)) {
              px = ax
              pz = az
              this.offsets[index] = avoid
              if (continuous) heading += Math.atan2(avoid - prev, 1.46 * dt) * 0.587
            } else this.offsets[index] = 0
          } else this.offsets[index] = 0
        }
        if (this.crowd) {
          if (motion && (traffic.length || a.crossing) && distSq < 64 ** 2) {
            const crossing = (a.crossing ??= { x: 0, z: 0, t: -Infinity, lost: 0 })
            const wait = detour(crossing, px, pz, yaw, t, traffic)
            motion.speed *= 1 - wait
            motion.watch = Math.max(motion.watch, wait)
            if (this.pen.ground.canStep(px + crossing.x, pz + crossing.z, y)) {
              px += crossing.x
              pz += crossing.z
            }
          }
          const person = this.citizens[index]
          const act = this.crowd.place(
            person,
            px,
            this.pen.ground.height(px, pz) ?? y,
            pz,
            heading,
            distSq,
            route.kind === 'attendants' ? 'stand' : 'walk',
          )
          if (plan && motion) {
            act.speed = motion.speed
            act.pause = motion.watch
            act.together = motion.watch * motion.abreast
            act.partner = plan.companion
          }
        }
      }
    }
    const [X, Z] = this.pen.city.home
    if (!still) this.stillAudio = false
    this.crowd?.finish(camera, this.frustum, low, still)
    this.birds(clock, X, Z)
    for (const batch of Object.values(this.batches)) {
      batch.visible = batch.count !== 0
      if (!batch.visible) continue
      batch.instanceMatrix.needsUpdate = true
      batch.instanceColor!.needsUpdate = true
    }
  }
  dispose() {
    this.crowd?.dispose()
    for (const mesh of Object.values(this.batches)) mesh.dispose()
    for (const mat of Object.values(this.materials)) mat.dispose()
    this.hull.dispose()
    this.group.clear()
  }
}
