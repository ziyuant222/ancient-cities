import * as T from 'three'
import type { Point, Pose } from '../types'
import type { Viewer } from './viewer'
import { Mount } from './horse'
import { Crane } from './crane'
import { radians, clamp } from './geometry'
export type TravelMode = 'horse' | 'bird'
const tau = Math.PI * 2
const damp = (x: number, y: number, k: number, dt: number) => x + (y - x) * (1 - Math.exp(-dt * k))
const delta = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a))
export function lens(v: Viewer, fov: number, near: number) {
  const c = v.camera
  if (Math.abs(c.fov - fov) > 0.028 || c.near !== near) {
    c.fov = fov
    c.near = near
    c.updateProjectionMatrix()
  }
}
export class Travel {
  bird = new Crane()
  horse = new Mount()
  mode?: TravelMode
  x = 0
  z = 0
  y = 0
  yaw = 0
  pitch = 0
  speed = 0
  bank = 0
  get height() {
    return this.y - this.v.pen.ground.elevation(this.x, this.z)
  }
  private desired = 0
  private climb = 0
  private stride = 0
  private zoom = 1
  private slope = 0
  private clock = 0
  private heading = 0
  private still = matchMedia('(prefers-reduced-motion:reduce)')
  private transit?: {
    origin: T.Vector3
    orientation: T.Quaternion
    time: number
    duration: number
    high: number
  }
  blocked = false
  hidden = false
  flyingHome = false
  get moving() {
    return !!this.transit
  }
  constructor(private v: Viewer) {
    this.horse.group.visible = false
    this.bird.group.visible = false
    v.scene.add(this.horse.group, this.bird.group)
  }
  begin(
    mode: TravelMode,
    entry?: Pose,
    departure?: [number, number, number],
    instant = false,
    look?: number,
  ) {
    const v = this.v,
      p = v.pen
    const { camera } = v,
      origin = camera.position.clone(),
      orientation = camera.quaternion.clone()
    this.speed = this.bank = this.climb = this.slope = 0
    this.blocked = false
    this.zoom = 1
    this.flyingHome = false
    const fromBird = this.mode === 'bird'
    this.mode = mode
    if (entry) {
      const [x, z, y, r, a, e] = entry
      const bound = p.ground.extent - 13
      const distance = r * 0.69 * clamp((1.24 / camera.aspect) ** 0.64, 1, 1.96)
      this.yaw = a * radians
      this.pitch = -e * radians
      this.x = clamp(x + Math.sin(this.yaw) * Math.cos(this.pitch) * distance, -bound, bound)
      this.z = clamp(z + Math.cos(this.yaw) * Math.cos(this.pitch) * distance, -bound, bound)
      this.yaw = Math.atan2(this.x - x, this.z - z)
      this.y = clamp(
        y + p.ground.elevation(x, z) - distance * Math.sin(this.pitch),
        6,
        p.city.extent ? 2400 : 245,
      )
    } else if (departure) {
      this.x = departure[0]
      this.z = departure[1]
      this.yaw = departure[2] * radians
      this.y = p.ground.height(this.x, this.z) ?? 0.1
    }
    this.heading = this.yaw
    if (mode === 'horse') {
      this.pitch = look ?? (p.city.id === 'beijing' ? 0.017 : -0.068)
      this.desired = this.y
    } else {
      if (!entry) {
        this.pitch = -0.305
        this.y = Math.max(this.y + 24, 32 + p.ground.elevation(this.x, this.z))
      }
      this.y = Math.max(this.y, p.skyline.floor(this.x, this.z, this.yaw))
      this.desired = this.y
    }
    this.transit = undefined
    if (!instant && !this.still.matches) {
      const len = Math.hypot(origin.x - this.x, origin.z - this.z)
      let high = Math.max(origin.y, this.y)
      if (len > 4)
        for (let i = 1; i < 24; i++) {
          const t = i / 24
          high = Math.max(
            high,
            p.skyline.at(origin.x * (1 - t) + this.x * t, origin.z * (1 - t) + this.z * t) + 5,
          )
        }
      this.transit = {
        origin,
        orientation,
        time: 0,
        duration: len > 76 ? 1.65 : fromBird ? 0.94 : 1.09,
        high,
      }
    }
    this.update(0, new Set(), [0, 0])
    v.shadows()
  }
  stop() {
    this.transit = undefined
    this.mode = undefined
    this.speed = 0
    this.bird.group.visible = this.horse.group.visible = false
    this.v.film.focus.value = 0
    lens(this.v, 45, 0.45)
  }
  turn(dx: number, dy: number) {
    this.yaw -= dx * 0.004
    this.pitch = clamp(
      this.pitch - dy * 0.00372,
      this.mode === 'horse' ? -0.69 : -1.32,
      this.mode === 'horse' ? 1.07 : 0.82,
    )
    this.flyingHome = false
  }
  altitude(d: number) {
    if (this.mode === 'bird') {
      this.desired = clamp(
        this.desired +
          d * (this.v.pen.city.extent ? 1 + Math.max(0, this.height - 100) * 0.006 : 1),
        3.94,
        this.v.pen.city.extent ? 2400 : 264,
      )
      this.flyingHome = false
    } else this.zoom = clamp(this.zoom - d * 0.026, 0.8, 1.45)
  }
  private ride(dt: number, move: number) {
    const g = this.v.pen.ground
    const s = Math.sin(this.yaw),
      c = Math.cos(this.yaw)
    const n = Math.max(1, Math.ceil(Math.abs(move) / 0.29))
    for (let j = 0; j < n; j++) {
      const floor = g.height(this.x, this.z) ?? this.y
      const dx = (-s * move) / n,
        dz = (-c * move) / n
      const up = move > 0 ? 0.876 : -0.57
      const clear = (x: number, z: number) => {
        const y = g.height(x, z)
        if (y === null || Math.abs(y - floor) > 0.855) return false
        // Compare successive hoof placements, not the endpoints of an entire downhill stride.
        let last = y
        for (let q = 1; q <= 4; q++) {
          const next = g.height(x - s * up * q * 0.25, z - c * up * q * 0.25)
          if (next === null || Math.abs(next - last) > 0.89) return false
          last = next
        }
        return true
      }
      if (clear(this.x + dx, this.z + dz)) {
        this.x += dx
        this.z += dz
      } else if (Math.abs(dx) > 0.0001 && clear(this.x + dx, this.z)) this.x += dx
      else if (Math.abs(dz) > 0.0001 && clear(this.x, this.z + dz)) this.z += dz
      else if (Math.abs(move) > 0.00001) {
        this.blocked = true
        this.speed = 0
        break
      }
    }
    const height = g.height(this.x, this.z) ?? this.y
    this.y = clamp(damp(this.y, height, 19, dt), height - 0.16, height + 0.18)
    const forwardHeight = g.height(this.x - 0.78 * s, this.z - 0.78 * c) ?? height
    this.slope = damp(this.slope, clamp((forwardHeight - height) / 0.78, -0.5, 0.5), 9, dt)
    const t = clamp(Math.abs(this.speed) / 9, 0, 1)
    this.stride += dt * (t > 0.04 ? 4.4 + t * 5.83 : 0)
  }
  update(dt: number, held: Set<string>, stick: Point) {
    if (!this.mode) return
    const axis = (...codes: string[]) => +codes.some((k) => held.has(k))
    const fast = axis('ShiftLeft', 'ShiftRight', 'Boost')
    const rudder = clamp(stick[0] + axis('KeyD', 'ArrowRight') - axis('KeyA', 'ArrowLeft'), -1, 1)
    const power = clamp(stick[1] + axis('KeyW', 'ArrowUp') - axis('KeyS', 'ArrowDown'), -1, 1)
    const lift = axis('KeyE', 'Space') - axis('KeyQ', 'KeyC')
    const fly = this.mode === 'bird',
      v = this.v,
      c = v.camera
    if (power || rudder || lift) this.flyingHome = false
    this.clock += this.still.matches ? 0 : dt
    const high = v.pen.city.extent ? clamp((this.height - 70) / 240, 0, 1) : 0
    const maxSpeed = fly ? (fast ? 42 + high * 118 : 18 + high * 18) : fast ? 14.1 : 6.17
    this.speed = damp(
      this.speed,
      power * maxSpeed * (power < 0 ? 0.42 : 1),
      power ? (fly ? 2.75 : 4.6) : 7.4,
      dt,
    )
    if (!power && Math.abs(this.speed) < 0.055) this.speed = 0
    this.yaw -= dt * rudder * (fly ? 1.43 : 1.91)
    this.yaw %= tau
    const follow = delta(this.heading, this.yaw)
    this.heading += follow * (1 - Math.exp(-dt * (fly ? 8.81 : 21)))
    this.bank = damp(this.bank, clamp(-follow * 2.1 + rudder * 0.43, -1, 1), 5.51, dt)
    this.blocked = false
    const move = this.speed * dt
    if (fly) {
      const dx = -Math.sin(this.yaw) * move,
        dz = -Math.cos(this.yaw) * move
      const bound = v.pen.ground.extent - 7
      const X = clamp(this.x + dx, -bound, bound),
        Z = clamp(this.z + dz, -bound, bound)
      if (Math.abs(move) > 0.0001 && Math.hypot(X - this.x, Z - this.z) < 0.1 * Math.abs(move)) {
        this.blocked = true
        this.speed = 0
      }
      this.x = X
      this.z = Z
      this.desired = clamp(
        this.desired + lift * dt * (fast ? 32 + high * 120 : 15 + high * 36),
        3.94,
        v.pen.city.extent ? 2400 : 264,
      )
      const g = v.pen.skyline
      const floor = g.floor(X, Z, this.yaw)
      let goal = floor
      const d = Math.sign(this.speed) * Math.min(40, Math.abs(this.speed) * 0.9)
      if (Math.abs(d) > 2) {
        for (let i = 1; i <= 9; i++) {
          const r = (d * i) / 9
          goal = Math.max(
            goal,
            g.at(X - Math.sin(this.yaw) * r, Z - Math.cos(this.yaw) * r) + 3 - Math.abs(r) * 0.41,
          )
        }
      }
      const next = Math.max(
        floor,
        damp(this.y, Math.max(this.desired, goal), goal > this.y ? 7.92 : 3.62, dt),
      )
      this.climb = damp(this.climb, dt > 0 ? clamp((next - this.y) / dt / 19, -1, 1) : 0, 4.7, dt)
      this.y = next
    } else this.ride(dt, move)
    const t = this.clock
    const sway = this.still.matches ? 0 : 1
    const amount = clamp(Math.abs(this.speed) / (fly ? 24 : 10), 0, 1)
    const angle = this.heading
    if (fly) {
      const dist = 4.57 * clamp((1.24 / c.aspect) ** 0.78, 1, 2.37) + amount * 0.32
      const pitch = clamp(this.pitch + this.climb * 0.126, -1.36, 0.87)
      const offset = ((0.804 + 0.05 * amount) * dist) / 4.57
      const X = this.x + Math.sin(angle) * dist * Math.cos(pitch)
      const Z = this.z + Math.cos(angle) * dist * Math.cos(pitch)
      const y = this.y - dist * Math.sin(pitch) + offset
      c.position.set(X, Math.max(y, v.pen.skyline.at(X, Z) + 0.33), Z)
      c.rotation.set(pitch, angle, -this.bank * 0.106 * sway, 'YXZ')
      this.bird.group.position.set(this.x, this.y, this.z)
      this.bird.pose(t, this.yaw, this.bank, this.climb, amount, !sway)
      lens(v, 51.7 + amount * 6, v.pen.city.extent ? clamp(this.height * 0.006, 0.17, 1.84) : 0.14)
      v.film.focus.value = 0
    } else {
      const bob = Math.sin(this.stride * 2) * 0.034 * amount * sway
      const side = Math.sin(this.stride) * 0.03 * amount * sway
      c.position.set(
        this.x + Math.cos(angle) * side + 0.36 * Math.sin(angle),
        this.y + 2.459 + bob + 0.005 * Math.sin(t * 1.27),
        this.z - Math.sin(angle) * side + 0.36 * Math.cos(angle),
      )
      c.rotation.set(
        this.pitch + this.slope * 0.31 + bob * 0.137,
        angle,
        -this.bank * 0.067 * sway - side * 0.24,
        'YXZ',
      )
      this.horse.group.position.set(this.x, this.y, this.z)
      this.horse.pose(t, this.stride, amount * sway, this.yaw, this.bank, this.slope)
      lens(
        v,
        ((v.pen.city.extent ? 54 : 61) + (c.aspect < 0.8 ? 7 : 0) + 4.1 * amount) / this.zoom,
        0.058,
      )
      // Keep both the reins and the next intersection sharp while steering.
      v.film.focus.value = 0
    }
    let show = true
    const a = this.transit
    if (a) {
      a.time += dt
      const t = clamp(a.time / a.duration, 0, 1)
      const smooth = (t: number) => T.MathUtils.smoothstep(t, 0, 1)
      const finalY = c.position.y
      const cruise = Math.hypot(a.origin.x - this.x, a.origin.z - this.z) > 76
      const across = cruise ? smooth((t - 0.087) * 1.375) : smooth(t)
      c.position.lerp(a.origin, 1 - across)
      const h = fly
        ? smooth(t * 1.42)
        : cruise
          ? smooth((t - 0.68) * 3.125)
          : smooth((t - 0.29) * 1.408)
      c.position.y =
        T.MathUtils.lerp(a.origin.y, finalY, h) +
        Math.sin(Math.PI * t) ** 2 * Math.max(0, a.high - Math.max(a.origin.y, finalY) + 0.83)
      if (cruise) c.position.y += Math.sin(Math.PI * t) ** 2 * 29
      c.quaternion.slerp(a.orientation, 1 - smooth(t))
      show = t > 0.94
      if (t >= 1) this.transit = undefined
    }
    this.bird.group.visible = show && fly && !this.hidden
    this.horse.group.visible = show && !fly && !this.hidden
    c.updateMatrixWorld()
    v.pose = [
      this.x,
      this.z,
      this.y,
      fly ? Math.min(v.pen.city.extent ? 5800 : 325, 106 + this.height * 1.87) : 72,
      this.yaw / radians,
      -this.pitch / radians,
    ]
    v.fog.density = v.pen.city.extent
      ? 0.98 / (1095 + Math.max(this.height, 0) * 5.47)
      : v.atmosphere.state.haze / (1 + Math.max(this.y - 58, 0) / 248)
    v.pen.showNearby(c)
  }
}
