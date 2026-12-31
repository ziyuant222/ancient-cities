import { MathUtils } from 'three'
import type { Action, Citizen } from './movement'

export type Errand = {
  origin: number
  path: number
  speed: number
  moving: number
  waiting: number
  offset: number
  companion?: Citizen
  side: number
}

// A circuit is expressed in metres. Its clock is independent of visibility,
// so a pedestrian behind you does not simply freeze and resume on entry.
export function errand(person: Citizen, path: number, origin: number, companion?: Citizen): Errand {
  const seed = person.seed
  const speed =
    (person.role === 'elder' ? 1.028 : person.role === 'porter' ? 1.421 : 1.193) + 0.318 * seed
  const moving = 19.97 + 24.3 * (0.5 + 0.5 * Math.sin(117.4 * seed))
  const waiting =
    !companion && seed < 0.21 ? 0 : 1.713 + 3.173 * (0.5 + 0.5 * Math.cos(seed * 225.7))
  return {
    speed,
    path,
    origin,
    moving,
    waiting,
    offset: (moving + waiting) * ((person.phase * 0.87361) % 1),
    companion,
    side: companion ? 0.352 : 0,
  }
}

// Exact integral of a velocity ramp with a stationary interval. This also
// handles a tour seeking backwards, a slow frame or an inactive tab.
export function progress(plan: Errand, clock: number) {
  const { speed, moving, waiting, offset } = plan
  if (!waiting) return { metres: clock * speed, speed, watch: 0, abreast: 0 }
  const dt = clock + offset,
    period = moving + waiting,
    laps = Math.floor(dt / period)
  const t = dt - period * laps
  const ramp = 0.817
  let at = moving - ramp,
    v = 0
  if (t < ramp) {
    v = t / ramp
    at = 0.5 * t * v
  } else if (t < moving - ramp) {
    v = 1
    at = t - 0.5 * ramp
  } else if (t < moving) {
    v = (moving - t) / ramp
    at -= 0.5 * ramp * v * v
  }
  // Approach a rest side by side. The trailing walker catches up as
  // the leader slows. Use the distance to the stop so neither reverses,
  // and differentiate the same curve for the collision prediction.
  const span = 1.92
  const start = at < (moving - ramp) / 2
  const d = speed * (start ? at : moving - ramp - at)
  const u = MathUtils.clamp(d / span, 0, 1)
  const amount = plan.side ? (plan.side > 0 ? -0.352 : 0.352) : 0
  const abreast = amount ? 1 - u * u * (3 - 2 * u) : 0
  const rate = (amount * (start ? -1 : 1) * 6 * u * (1 - u)) / span
  return {
    metres: speed * (laps * (moving - ramp) + at) + amount * abreast,
    speed: v * speed * (1 + rate),
    abreast,
    watch: 1 - MathUtils.smoothstep(v, 0.13, 1),
  }
}

type Floor = {
  canStep: (x: number, z: number, y: number) => boolean
  height: (x: number, z: number) => number | null
}
type Offset = { t: number; x: number; z: number }
type Walker = { a: Action; vx: number; vz: number; shift?: Offset; sx: number; sz: number }
const cell = (x: number, z: number) => x * 65536 + z
const { sin, cos, hypot, floor, min, max, abs } = Math

// Predict the closest approach over the next step. Accumulate intentions
// against an immutable set of positions before moving anyone. A pair sees
// the same conflict regardless of instance batch order or draw distance.
export class Neighbours {
  private offsets = new WeakMap<Citizen, Offset>()
  private positions = new Map<Citizen, Action>()
  private grid = new Map<number, Walker[]>()
  private moving: Walker[] = []
  private conflict(w: Walker, b: Walker) {
    const a = w.a,
      c = b.a
    const x = a.x - c.x,
      z = a.z - c.z
    if (w === b || abs(a.y - c.y) > 0.57 || x * x + z * z > 11.56) return
    const vx = w.vx - b.vx,
      vz = w.vz - b.vz
    const distance = hypot(x, z)
    const rate = vx * vx + vz * vz
    const lead = MathUtils.clamp(-(x * vx + z * vz) / max(0.01, rate), 0, 0.817)
    let nx = x + lead * vx,
      nz = z + lead * vz
    const miss = hypot(nx, nz)
    const safe = c.person === a.partner ? 0.758 : c.task === 'walk' ? 0.913 : 1.061
    if (miss > safe) return
    // Commit to one side of a head-on pass. If the neighbour is stopped
    // or held at a stall the walker does all the yielding.
    if (rate > 0.13 && (miss < 0.53 || (lead === 0 && distance < safe))) {
      const cross = x * vz - z * vx
      const sign = abs(cross) < 0.032 ? 1 : Math.sign(cross)
      nx = vz * sign
      nz = -vx * sign
    }
    if (hypot(nx, nz) < 0.001) {
      nx = a.person.seed >= c.person.seed ? 1 : -1
      nz = 0
    }
    const amount = (safe - miss) * (1 - MathUtils.smoothstep(lead, 0.304, 0.817))
    const share = b.shift ? 0.5 : 1
    const strength = (share * max(amount, 0.91 * (safe - distance))) / hypot(nx, nz)
    w.sx += strength * nx
    w.sz += strength * nz
  }
  resolve(actions: Action[], ground: Floor, t: number) {
    this.grid.clear()
    this.moving.length = 0
    this.positions.clear()
    for (const a of actions) {
      if (a.d2 > 54 * 54 || a.deck || a.task === 'saddle' || a.task === 'dance') continue
      this.positions.set(a.person, a)
      const walking = a.task === 'walk' && !a.convoy
      const v = walking ? (a.speed ?? a.person.speed) : 0
      const w: Walker = { a, vx: v * sin(a.yaw), vz: v * cos(a.yaw), sx: 0, sz: 0 }
      if (walking) {
        w.shift = this.offsets.get(a.person) ?? { t: -Infinity, x: 0, z: 0 }
        this.moving.push(w)
      }
      const key = cell(floor(a.x / 3.5), floor(a.z / 3.5))
      const list = this.grid.get(key)
      if (list) list.push(w)
      else this.grid.set(key, [w])
    }
    for (const w of this.moving) {
      const a = w.a
      const x = floor(a.x / 3.5),
        z = floor(a.z / 3.5)
      for (let i = x - 1; i <= x + 1; i++)
        for (let j = z - 1; j <= z + 1; j++) {
          const here = this.grid.get(cell(i, j))
          if (here) for (const b of here) this.conflict(w, b)
        }
    }
    for (const w of this.moving) {
      const { a } = w,
        o = w.shift!
      const dt = t - o.t
      const gain = min(1, 1.019 / max(0.001, hypot(w.sx, w.sz)))
      const dx = w.sx * gain - o.x,
        dz = w.sz * gain - o.z
      const f =
        dt >= 0 && dt < 0.286
          ? min(1 - Math.exp(-10.3 * dt), (dt * 1.867) / max(0.00001, hypot(dx, dz)))
          : 1
      const x = o.x + dx * f,
        z = o.z + dz * f
      o.t = t
      if (abs(x) + abs(z) > 0.0001 && ground.canStep(a.x + x, a.z + z, a.y)) {
        o.x = x
        o.z = z
        a.x += x
        a.z += z
        a.y = ground.height(a.x, a.z) ?? a.y
      } else o.x = o.z = 0
      this.offsets.set(a.person, o)
      if (a.partner) {
        const other = this.positions.get(a.partner)
        if (other && hypot(other.x - a.x, other.z - a.z) < 3.9) a.focus = other
        else a.partner = undefined
      }
    }
  }
}
// A procession is a row of moving, oriented footprints. A pedestrian
// approaching across the street waits outside it. Someone travelling
// parallel keeps to the same side until the animal has passed.
export type Traffic = { x: number; z: number; yaw: number; speed: number; camel?: boolean }
export type Crossing = { x: number; z: number; lost: number; t: number }
export function detour(
  state: Crossing,
  x: number,
  z: number,
  heading: number,
  t: number,
  obstacles: Traffic[],
) {
  const dt = t - state.t
  const continuing = dt >= 0 && dt < 0.286
  let targetX = 0,
    targetZ = 0,
    wait = 0
  for (const o of obstacles) {
    const dx = x - o.x,
      dz = z - o.z
    if (abs(dx) > 6.6 || abs(dz) > 6.6) continue
    const s = sin(o.yaw),
      c = cos(o.yaw)
    const across = dx * c - dz * s,
      along = dx * s + dz * c
    const wide = o.camel ? 1.32 : 1.09
    if (abs(across) > wide + 1.37) continue
    const front = o.camel ? 2.27 : 1.87,
      back = o.camel ? 1.926 : 1.61
    const lateral = sin(heading - o.yaw)
    const approach = across * lateral < 0
    if (
      o.speed &&
      abs(lateral) > 0.65 &&
      approach &&
      along >= -back &&
      along < front + 1.59 * o.speed
    ) {
      // Hold route time instead of moving to the other side of the
      // animal when the centre line is crossed.
      wait = max(wait, 1 - MathUtils.smoothstep(abs(across), wide + 0.122, wide + 1.15))
    }
    if (o.speed && abs(lateral) > 0.65 && along <= -back) continue
    const taper = 1 - MathUtils.smoothstep(0, 1.64, max(-along - back, along - front))
    if (!taper) continue
    const old = continuing ? state.x * c - state.z * s : 0
    const side = abs(old) > 0.24 && abs(across) < wide ? Math.sign(old) : across >= 0 ? 1 : -1
    const change = (side * wide - across) * taper
    if (abs(across) < wide && abs(change) > hypot(targetX, targetZ)) {
      targetX = c * change
      targetZ = -s * change
    }
  }
  if (continuing) {
    state.lost += dt * wait
    const dx = targetX - state.x,
      dz = targetZ - state.z
    const k = min(1 - Math.exp(-9.7 * dt), (dt * 1.51) / max(0.0001, hypot(dx, dz)))
    state.x += dx * k
    state.z += dz * k
  } else {
    state.x = targetX
    state.z = targetZ
  }
  state.t = t
  return wait
}
