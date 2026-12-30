import * as T from 'three'
import { Textures } from './surfaces'
import type { City, Pose } from '../types'
import { Atmosphere } from './weather'
import { Film } from './film'
import { hills, water } from './horizon'
import { lightState, Pen } from './pen'
import { Activity } from './activity'
import { buildCity } from './city'
import { radians } from './geometry'

export class Viewer {
  scene = new T.Scene()
  camera = new T.PerspectiveCamera(45, 1, 0.45, 4000)
  renderer: T.WebGLRenderer
  textures: Textures
  pen!: Pen
  activity!: Activity
  private still = matchMedia('(prefers-reduced-motion: reduce)')
  lights = lightState()
  atmosphere: Atmosphere
  film: Film
  mountains?: T.Group
  river?: ReturnType<typeof water>
  sun = new T.DirectionalLight(0xffdfac, 3.11)
  hemi = new T.HemisphereLight(0xd8ebf6, 0xf2c291, 1.49)
  fog = new T.FogExp2('#f8e9ce', 0.0025)
  low: boolean
  pose!: Pose
  constructor(public canvas: HTMLCanvasElement) {
    this.low = innerWidth < 740
    this.renderer = new T.WebGLRenderer({
      canvas,
      alpha: false,
      antialias: true,
      powerPreference: 'high-performance',
    })
    const renderer = this.renderer
    this.textures = new Textures(renderer)
    this.atmosphere = new Atmosphere(this.lights, this.textures)
    this.film = new Film(renderer, this.lights, this.low)
    renderer.info.autoReset = false
    renderer.shadowMap.enabled = true
    renderer.shadowMap.autoUpdate = false
    renderer.shadowMap.type = T.PCFShadowMap
    this.sun.castShadow = true
    this.sun.shadow.mapSize.setScalar(this.low ? 1536 : 3072)
    this.sun.shadow.normalBias = 0.074
    this.sun.shadow.bias = -0.000076
    this.sun.shadow.radius = 1.46
    this.scene.add(this.sun, this.sun.target, this.hemi, this.atmosphere.mesh)
    this.scene.fog = this.fog
    this.resize()
  }
  load(city: City) {
    if (this.pen) {
      this.scene.remove(this.activity.group)
      this.activity.dispose()
      this.scene.remove(this.pen.group)
      this.pen.dispose()
    }
    if (this.mountains) {
      this.scene.remove(this.mountains)
      this.mountains.traverse((m) => {
        if (m instanceof T.Mesh) {
          m.geometry.dispose()
          m.material.dispose()
        }
      })
    }
    if (this.river) {
      this.scene.remove(this.river)
      this.river.geometry.dispose()
      this.river.dispose()
    }
    this.film.lanterns.value = null
    this.atmosphere.set(city.theme)
    this.atmosphere.light(this.sun, this.hemi, this.fog)
    this.camera.near = 0.45
    this.camera.far = city.extent ? 55000 : 4000
    this.camera.updateProjectionMatrix()
    this.pen = new Pen(city, this.lights, this.textures)
    buildCity(this.pen)
    this.activity = new Activity(this.pen)
    this.scene.add(this.activity.group)
    this.mountains = hills(this.pen)
    this.scene.add(this.mountains, this.pen.group)
    this.river = city.extent ? undefined : water(this.pen, this.low)
    if (this.river) this.scene.add(this.river)
    this.setPose(city.home)
    this.shadows()
  }
  setDetail(show: boolean) {
    this.pen.infillGroup.visible = show
    this.activity.group.visible = show
    this.shadows()
  }
  setPose(pose: Pose) {
    this.pose = [...pose]
    const [x, z, base, r, a, e] = pose,
      y = base + this.pen.ground.elevation(x, z),
      s = r * Math.cos(e * radians)
    this.camera.position.set(
      x + s * Math.sin(a * radians),
      y + r * Math.sin(e * radians),
      z + s * Math.cos(a * radians),
    )
    if (this.pen.city.extent) {
      this.camera.position.y = Math.max(
        this.camera.position.y,
        this.pen.ground.elevation(this.camera.position.x, this.camera.position.z) + 1.2,
      )
      // At 30 km a street-level near plane would quantize water and
      // its bank to the same depth. Keep all buildings ahead of the clip.
      const n = Math.max(0.32, r * 0.003, (this.camera.position.y - 174) * 0.367)
      if (this.camera.near !== n) {
        this.camera.near = n
        this.camera.updateProjectionMatrix()
      }
    }
    this.camera.lookAt(x, y, z)
    this.camera.updateMatrixWorld()
    this.pen.showNearby(this.camera)
    this.fog.density = this.pen.city.extent
      ? 1 / (1251 + r * (2.83 + 4.98 * T.MathUtils.smoothstep(r, 2700, 10400)))
      : this.atmosphere.state.haze / (1 + Math.max(r - 180, 0) / 355)
  }
  shadows() {
    const wide = this.pen.city.extent
    const [cx, cz, , distance] = this.pose
    const pos = this.camera.position
    const h = pos.y - this.pen.ground.elevation(pos.x, pos.z)
    const local = wide && h < 49 && distance < 227
    const r = local ? Math.max(47, 35 + h * 5.1) : Math.min(585, Math.max(65, distance * 0.87))
    const forward = this.camera.getWorldDirection(this.shadowAxis)
    const x = local ? Math.round((pos.x + forward.x * r * 0.606) / 3) * 3 : cx
    const z = local ? Math.round((pos.z + forward.z * r * 0.606) / 3) * 3 : cz
    this.sun.shadow.normalBias = local ? Math.max(0.031, Math.min(0.109, r * 0.00062)) : 0.074
    this.sun.shadow.bias = local ? -0.000011 : -0.000076
    this.sun.shadow.radius = local ? 2.08 : 1.46
    const y = this.pen.ground.elevation(x, z)
    this.sun.position.set(x, y, z).addScaledVector(this.lights.sun.value, 735)
    this.sun.target.position.set(x, y, z)
    Object.assign(this.sun.shadow.camera, {
      left: -r,
      right: r,
      top: r,
      bottom: -r,
      near: 1,
      far: 1480,
    })
    this.sun.shadow.camera.updateProjectionMatrix()
    this.renderer.shadowMap.needsUpdate = true
  }
  lighting(night: number, dt: number) {
    const last = this.lights.night.value
    if (last === night) return
    const k = (this.lights.night.value =
      last < night ? Math.min(night, last + dt * 1.14) : Math.max(night, last - dt * 1.14))
    this.atmosphere.light(this.sun, this.hemi, this.fog)
    this.shadows()
  }
  resize() {
    const w = this.canvas.clientWidth || innerWidth,
      h = this.canvas.clientHeight || innerHeight
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75, Math.sqrt(3100000 / (w * h))))
    this.renderer.setSize(w, h, false)
    this.film.resize()
    this.previousNight = -1
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
  }
  private previousView = new T.Matrix4()
  private previousProjection = new T.Matrix4()
  private lastTime = 0
  private previousNight = -1
  private shadowAxis = new T.Vector3()
  private shadowFrame = -100
  draw(now: number, seconds?: number) {
    const still = this.still.matches
    const changed =
      this.textures.changed ||
      this.renderer.shadowMap.needsUpdate ||
      this.previousNight !== this.lights.night.value ||
      !this.previousView.equals(this.camera.matrixWorldInverse) ||
      !this.previousProjection.equals(this.camera.projectionMatrix)
    if (!changed && (still || now - this.lastTime < (this.low ? 40 : 31))) return
    this.textures.changed = false
    this.lastTime = now
    this.previousNight = this.lights.night.value
    this.previousView.copy(this.camera.matrixWorldInverse)
    this.previousProjection.copy(this.camera.projectionMatrix)
    // A still shot can freeze on an authored instant, e.g. the middle of
    // a crossing, without making the user's reduced-motion preference animate.
    const sampledTime = seconds ?? (still ? 0 : now * 0.001)
    this.lights.seconds.value = sampledTime
    if (this.activity.group.visible) this.activity.update(sampledTime, this.camera, this.low, still)
    if (this.lights.night.value > 0.0001) {
      const { x, z } = this.camera.position,
        field = this.pen.lanterns
      this.film.lanterns.value = this.pen.city.extent
        ? field.field(this.pen.infillGroup.visible, x, this.pen.ground.elevation(x, z), z)
        : field.field(this.pen.infillGroup.visible)
      this.film.lightOrigin.copy(field.origin)
    }
    const pos = this.camera.position
    const high = pos.y - this.pen.ground.elevation(pos.x, pos.z)
    const local = !!this.pen.city.extent && high < 57 && this.activity.group.visible
    if (local && (changed || !still) && now - this.shadowFrame >= (this.low ? 72 : 34)) {
      this.shadowFrame = now
      this.shadows()
    }
    this.film.draw(
      this.scene,
      this.camera,
      this.sun,
      this.pen.city.extent ? 1 - T.MathUtils.smoothstep(high, 18, 62) : 0,
    )
  }
}
