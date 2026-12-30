import { landing } from './skyline'
import { Travel, lens, type TravelMode } from './travel'
import * as T from 'three'
import type { Point, Pose, Site } from '../types'
import { clamp, radians } from './geometry'
import { radiusOf } from '../catalog.mjs'
import type { Viewer } from './viewer'
export type Mode = 'vista' | 'walk' | TravelMode
export const sitePose = (s: Site): Pose => {
  if (s.view) return [...s.view]
  let y =
    (
      {
        courtgate: 8,
        gate: 13,
        iron: 25,
        pagoda: 18,
        brick: 26,
        palace: 14,
        hall: 10,
        tower: 13,
        circle: 12,
      } as Record<string, number>
    )[s.kind] ?? 5
  y *= s.size ?? 1
  return [
    s.at[0],
    s.at[1],
    y,
    Math.max(65, radiusOf(s) * 2.53, y * 4.6),
    ((s.angle ?? 0) + 23) % 360,
    18,
  ]
}
export function labelHeight(site: Site) {
  const kinds: Record<string, number> = {
    tower: 9 * (site.levels ?? 3) + 6,
    courtgate: 21,
    seven: 6,
    gate: 31,
    hall: 35,
    palace: 38,
    temple: 17,
    pagoda: 8 * (site.levels ?? 5) + 12,
    brick: 7.3 * (site.levels ?? 7) + 10,
    iron: 3.9 * (site.levels ?? 13) + 10,
    circle: 37,
    bow: 14,
    garden: 15,
    five: 5,
    market: 11,
    pavilion: 11,
    watergate: 26,
    street: 10,
    stone: 5,
  }
  return (kinds[site.kind] ?? 7) * (site.size ?? 1)
}
function wrap(a: number) {
  return ((((a + 540) % 360) + 360) % 360) - 180
}
type Animation = { start: number; ms: number; from: Pose; to: Pose }
const nearestAngle = (a: number, b: number) => a + wrap(b - a)
function fit(r: number, aspect: number) {
  return r * clamp((1.3 / aspect) ** 0.73, 1, 2.35)
}
export class Navigation {
  mode: Mode = 'vista'
  overview = false
  // The URL describes where this tour began. Changing mounts keeps that
  // place, but choosing a new entry or returning home resets it.
  departure?: Site
  travel: Travel
  get mounted() {
    return this.mode === 'horse' || this.mode === 'bird'
  }
  animation?: Animation
  held = new Set<string>()
  touches = new Map<number, Point>()
  joystick: Point = [0, 0]
  private down?: { x: number; y: number; t: number }
  private lastShadow = 0
  private shadowPose: Pose = [0, 0, 0, 0, 0, 0]
  private walkX = 0
  private walkZ = 0
  private yaw = 0
  private pitch = 0
  private eye = 2
  private pace = 0
  private before?: Pose
  drift = 0
  onPick = (_id: string) => {}
  onInput = () => {}
  onMode = () => {}
  onNoGround = () => {}
  constructor(public v: Viewer) {
    this.travel = new Travel(v)
    const el = v.canvas
    el.addEventListener('contextmenu', (e) => e.preventDefault())
    el.addEventListener('pointerdown', (e) => {
      if (e.button > 2) return
      this.touches.set(e.pointerId, [e.clientX, e.clientY])
      el.setPointerCapture(e.pointerId)
      this.down =
        this.touches.size === 1 ? { x: e.clientX, y: e.clientY, t: performance.now() } : undefined
    })
    el.addEventListener('pointermove', (e) => {
      const prev = this.touches.get(e.pointerId)
      if (!prev) return
      const dx = e.clientX - prev[0],
        dy = e.clientY - prev[1]
      if (this.down && Math.hypot(e.clientX - this.down.x, e.clientY - this.down.y) < 4) return
      this.down = undefined
      this.interrupt()
      if (this.touches.size > 1) {
        const other = Array.from(this.touches.entries()).find(([k]) => k !== e.pointerId)![1]
        const old = Math.hypot(other[0] - prev[0], other[1] - prev[1]),
          len = Math.hypot(other[0] - e.clientX, other[1] - e.clientY)
        if (this.mounted) this.travel.altitude((old - len) * 0.26)
        if (this.mode === 'vista') {
          this.zoom(clamp(old / Math.max(len, 1), 0.65, 1.6))
          this.pan(dx * 0.5, dy * 0.5)
        }
      } else if (this.mounted) this.travel.turn(dx, dy)
      else if (this.mode === 'walk') {
        this.yaw -= dx * 0.00385
        this.pitch = clamp(this.pitch - dy * 0.0036, -1.26, 1.43)
      } else if (e.buttons === 2 || e.buttons === 4 || e.shiftKey) this.pan(dx, dy)
      else {
        const p = this.v.pose
        p[4] = wrap(p[4] - dx * 0.26)
        p[5] = clamp(p[5] + dy * 0.21, 3, 88)
        this.v.setPose(p)
      }
      this.touches.set(e.pointerId, [e.clientX, e.clientY])
    })
    const up = (e: PointerEvent) => {
      this.touches.delete(e.pointerId)
      if (
        e.type === 'pointerup' &&
        e.button === 0 &&
        this.down &&
        performance.now() - this.down.t < 660
      ) {
        const id = this.pick(e.clientX, e.clientY)
        if (id) this.onPick(id)
      }
      this.down = undefined
    }
    el.addEventListener('pointercancel', up)
    el.addEventListener('pointerup', up)
    el.addEventListener('lostpointercapture', up)
    el.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault()
        if (this.mounted)
          this.travel.altitude(clamp(e.deltaY * (e.deltaMode ? 0.9 : 0.055), -15, 15))
        if (this.mode === 'vista') {
          this.interrupt()
          this.zoom(Math.exp(clamp(e.deltaY * (e.deltaMode ? 0.03 : 0.0012), -0.48, 0.48)))
        }
      },
      { passive: false },
    )
    window.addEventListener('keydown', (e) => {
      if (
        e.metaKey ||
        e.altKey ||
        e.ctrlKey ||
        document.querySelector('dialog[open],#pause:not([hidden])') ||
        (e.target as HTMLElement)?.closest('input,select,textarea,[contenteditable]')
      )
        return
      if (
        [
          'KeyA',
          'KeyS',
          'KeyW',
          'KeyD',
          ...(this.mode === 'bird' ? ['KeyE', 'KeyQ', 'KeyC', 'Space'] : []),
          'ArrowUp',
          'ArrowDown',
          'ArrowLeft',
          'ArrowRight',
          'ShiftLeft',
          'ShiftRight',
        ].includes(e.code)
      ) {
        e.preventDefault()
        this.interrupt()
        this.held.add(e.code)
      }
    })
    window.addEventListener('keyup', (e) => this.held.delete(e.code))
    window.addEventListener('blur', () => this.clearKeys())
  }
  clearKeys() {
    this.held.clear()
    this.touches.clear()
    this.joystick = [0, 0]
  }
  interrupt() {
    this.animation = undefined
    this.onInput()
  }
  pick(x: number, y: number) {
    const rect = this.v.canvas.getBoundingClientRect()
    const ray = new T.Raycaster()
    ray.setFromCamera(
      new T.Vector2(((x - rect.left) / rect.width) * 2 - 1, 1 - ((y - rect.top) / rect.height) * 2),
      this.v.camera,
    )
    const hit = ray.intersectObjects(
      [...this.v.pen.siteOf.keys()].filter((o) => o.visible),
      false,
    )
    for (const o of hit) {
      // A single joined building (e.g. Taiye) uses slot zero.
      const id = this.v.pen.siteOf.get(o.object)?.get(o.instanceId ?? 0)
      if (id) return id
      if (o.distance > 4) break
    }
    return ''
  }
  zoom(factor: number) {
    if (this.mounted) {
      this.travel.altitude((factor - 1) * 22)
      return
    }
    if (this.mode === 'walk') return
    const p = this.v.pose
    p[3] = clamp(p[3] * factor, 9, this.v.pen.city.extent ? 34600 : 1680)
    this.v.setPose(p)
  }
  pan(dx: number, dy: number) {
    const p = this.v.pose,
      k = (p[3] * 0.86) / this.v.canvas.clientHeight,
      a = p[4] * radians
    const edge = this.v.pen.ground.extent - 15
    p[0] = clamp(p[0] - k * (Math.cos(a) * dx + Math.sin(a) * dy), -edge, edge)
    p[1] = clamp(p[1] + k * (Math.sin(a) * dx - Math.cos(a) * dy), -edge, edge)
    this.v.setPose(p)
  }
  fly(pose: Pose, ms = 1250, autoFit = true) {
    this.overview = false
    this.leaveWalk(false)
    this.clearKeys()
    const from: Pose = [...this.v.pose],
      to: Pose = [...pose]
    if (autoFit) to[3] = fit(to[3], this.v.camera.aspect)
    to[4] = nearestAngle(from[4], to[4])
    if (ms === 0 || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      this.animation = undefined
      this.v.setPose(to)
      this.v.shadows()
    } else this.animation = { start: performance.now(), ms, from, to }
  }
  planView(ms = 1200) {
    this.fly(
      [
        0,
        this.v.pen.city.extent ? 303 : 0,
        1,
        this.v.pen.city.extent
          ? Math.min(34600, 14450 / Math.min(1, this.v.camera.aspect))
          : Math.min(1540, 1055 / Math.min(1, this.v.camera.aspect)),
        0,
        86,
      ],
      ms,
      false,
    )
    this.overview = true
  }
  go(mode: TravelMode, site?: Site, home = false, instant = false) {
    this.overview = false
    this.clearKeys()
    this.animation = undefined
    const city = this.v.pen.city
    const switched = this.mounted && !home && !site
    if (!switched && this.mode === 'vista') this.before = [...this.v.pose]
    let start: [number, number, number] | undefined,
      entry: Pose | undefined,
      look: number | undefined
    if (mode === 'bird') {
      if (!switched) entry = site ? sitePose(site) : city.home
    } else {
      const t = this.travel
      const place = switched
        ? { x: t.x, z: t.z, yaw: t.yaw, pitch: 0 }
        : site
          ? this.approach(site)
          : { x: city.walk[0], z: city.walk[1], yaw: city.walk[2] * radians, pitch: 0 }
      if (!place) return this.onNoGround()
      const land = landing(this.v.pen.ground, place.x, place.z, place.yaw)
      if (!land) return this.onNoGround()
      start = [...land, place.yaw / radians]
      if (site && !switched) look = clamp(place.pitch * 0.75 - 0.038, -0.135, 0.241)
    }
    this.departure = switched ? this.departure : site
    this.mode = mode
    this.travel.begin(mode, entry, start, instant, look)
    this.travel.flyingHome = mode === 'bird' && !!entry && !site
    this.onMode()
  }
  private approach(s?: Site) {
    const city = this.v.pen.city
    let [x, z, yaw] = city.walk
    let pitch = 5
    if (s) {
      // Orbit views often look across a river or a roof. Enter on the approach to the site.
      const a = (s.angle ?? 0) * radians
      const k = s.size ?? 1
      const [u, w, tilt] =
        s.approach ??
        {
          palace: [0, 91, 8],
          gate: [0, 54, 10],
          hall: [0, 69, 11],
          courtgate: [0, 34, 10],
          brick: [0, 45, 25],
          tower: [0, 38, 18],
          iron: [0, 38, 26],
          pagoda: [0, 39, 24],
          market: [0, 22, 3],
          street: [0, 30, 5],
          pavilion: [0, 24, 8],
          temple: [0, 26, 7],
          garden: [0, 34, 6],
          causeway: [0, 55, 4],
          stone: [0, 38, 3],
          bow: [0, 41, 8],
          five: [0, 30, 5],
          seven: [0, 32, 5],
          watergate: [40, 25, 7],
          circle: [0, 61, 13],
        }[s.kind]
      pitch = tilt
      x = s.at[0] + k * (u * Math.cos(a) + w * Math.sin(a))
      z = s.at[1] + k * (w * Math.cos(a) - u * Math.sin(a))
    }
    const point = landing(this.v.pen.ground, x, z, yaw * radians)
    if (!point) return undefined
    const [X, Z] = point
    let angle = s ? Math.atan2(X - s.at[0], Z - s.at[1]) : yaw * radians
    if (city.id === 'changan' && s?.id === 'hanyuan' && s.kind === 'palace')
      angle = (s.angle ?? 0) * radians
    return { x: X, z: Z, yaw: angle, pitch: pitch * radians }
  }
  enterWalk(s?: Site) {
    const place = this.approach(s)
    if (!place) return this.onNoGround()
    this.overview = false
    if (this.mounted) {
      this.travel.stop()
      this.mode = 'vista'
    }
    lens(this.v, 59, 0.14)
    if (this.mode === 'vista') this.before = [...this.v.pose]
    const { x: X, z: Z } = place
    this.animation = undefined
    this.mode = 'walk'
    this.walkX = X
    this.walkZ = Z
    this.yaw = place.yaw
    this.pitch = place.pitch
    this.eye = (this.v.pen.ground.height(X, Z) ?? 0) + 1.96
    this.clearKeys()
    this.walk(0)
    this.v.shadows()
    this.onMode()
  }
  leaveWalk(restore = true) {
    if (this.mounted) {
      const t = this.travel
      t.stop()
      this.clearKeys()
      this.mode = 'vista'
      this.v.setPose([
        t.x,
        t.z,
        t.y - this.v.pen.ground.elevation(t.x, t.z),
        12,
        t.yaw / radians,
        16,
      ])
      this.onMode()
      if (restore) this.fly(this.before ?? this.v.pen.city.home, 850, false)
      return
    }
    if (this.mode !== 'walk') return
    lens(this.v, 45, 0.45)
    this.clearKeys()
    this.mode = 'vista'
    this.onMode()
    const [x, z] = [this.walkX, this.walkZ]
    this.v.setPose([x, z, 1.9, 10, this.yaw / radians, 8])
    if (restore) this.fly(this.before ?? this.v.pen.city.home, 850, false)
  }
  private axis(...keys: string[]) {
    return keys.some((k) => this.held.has(k)) ? 1 : 0
  }
  private walk(dt: number) {
    const x = this.joystick[0] + this.axis('KeyD') - this.axis('KeyA'),
      z = this.joystick[1] + this.axis('KeyW', 'ArrowUp') - this.axis('KeyS', 'ArrowDown')
    this.yaw += dt * 1.8 * (this.axis('ArrowLeft') - this.axis('ArrowRight'))
    const speed =
      (dt * (this.axis('ShiftLeft', 'ShiftRight') ? 14 : 6.2)) / Math.max(1, Math.hypot(x, z))
    const dx = (x * Math.cos(this.yaw) - z * Math.sin(this.yaw)) * speed,
      dz = (-x * Math.sin(this.yaw) - z * Math.cos(this.yaw)) * speed
    const g = this.v.pen.ground
    const floor = g.height(this.walkX, this.walkZ) ?? 0
    if (dx && g.canStep(this.walkX + dx, this.walkZ, floor)) this.walkX += dx
    if (dz && g.canStep(this.walkX, this.walkZ + dz, g.height(this.walkX, this.walkZ) ?? floor))
      this.walkZ += dz
    this.eye += ((g.height(this.walkX, this.walkZ) ?? 0) + 1.96 - this.eye) * Math.min(1, dt * 14)
    if (x || z) this.pace += dt * 10
    this.v.camera.position.set(this.walkX, this.eye + Math.sin(this.pace) * 0.034, this.walkZ)
    this.v.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ')
    this.v.camera.updateMatrixWorld()
    this.v.pose = [this.walkX, this.walkZ, 2, 46, this.yaw / radians, 0]
    this.v.fog.density = this.v.pen.city.extent ? 0.00113 : 0.00268
    this.v.pen.showNearby(this.v.camera)
  }
  update(now: number, dt: number) {
    const a = this.animation
    if (this.mounted) this.travel.update(dt, this.held, this.joystick)
    else if (this.mode === 'walk') this.walk(dt)
    else if (a) {
      const t = clamp((now - a.start) / a.ms, 0, 1),
        e = t * t * (3 - 2 * t)
      const pose = a.to.map((v, i) => a.from[i] * (1 - e) + v * e) as Pose
      const distance = Math.hypot(a.to[0] - a.from[0], a.to[1] - a.from[1])
      if (distance > 100)
        pose[2] +=
          Math.sin(Math.PI * e) * Math.min(this.v.pen.city.extent ? 740 : 121, distance * 0.28)
      this.v.setPose(pose)
      if (t >= 1) {
        this.animation = undefined
        this.v.shadows()
      }
    } else if (this.held.size) {
      this.pan(
        (this.axis('ArrowLeft', 'KeyA') - this.axis('ArrowRight', 'KeyD')) * dt * 482,
        (this.axis('ArrowUp', 'KeyW') - this.axis('ArrowDown', 'KeyS')) * dt * 482,
      )
    } else if (this.drift !== 0) {
      const pose = this.v.pose
      pose[4] += this.drift * dt
      this.v.setPose(pose)
    }
    const [x, z, , r] = this.v.pose
    if (
      now - this.lastShadow > 150 &&
      (Math.hypot(x - this.shadowPose[0], z - this.shadowPose[1]) > Math.max(8, r * 0.21) ||
        Math.abs(this.shadowPose[3] - r) > r * 0.25)
    ) {
      this.shadowPose = [...this.v.pose]
      this.lastShadow = now
      this.v.shadows()
    }
  }
}
