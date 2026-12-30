import * as T from 'three'
import type { City, Pose } from '../types'
import { sky, hills, water } from './horizon'
import { lightState, Pen } from './pen'
import { Activity } from './activity'
import { buildCity } from './city'
import { radians } from './geometry'

export class Viewer {
  scene = new T.Scene()
  camera = new T.PerspectiveCamera(45, 1, 0.45, 4000)
  renderer: T.WebGLRenderer
  pen!: Pen
  activity!: Activity
  private still = matchMedia('(prefers-reduced-motion: reduce)')
  lights = lightState()
  sky = sky(this.lights)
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
    renderer.shadowMap.enabled = true
    renderer.shadowMap.autoUpdate = false
    renderer.shadowMap.type = T.PCFShadowMap
    this.sun.castShadow = true
    this.sun.shadow.mapSize.setScalar(this.low ? 1024 : 2048)
    this.sun.shadow.normalBias = 0.124
    this.sun.shadow.bias = -0.00028
    this.sun.shadow.radius = 2.16
    this.scene.add(this.sun, this.sun.target, this.hemi, this.sky)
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
    this.pen = new Pen(city, this.lights)
    buildCity(this.pen)
    this.activity = new Activity(this.pen)
    this.scene.add(this.activity.group)
    this.mountains = hills(this.pen)
    this.scene.add(this.mountains, this.pen.group)
    this.river = water(this.pen, this.low)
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
    const [x, z, y, r, a, e] = pose,
      s = r * Math.cos(e * radians)
    this.camera.position.set(
      x + s * Math.sin(a * radians),
      y + r * Math.sin(e * radians),
      z + s * Math.cos(a * radians),
    )
    this.camera.lookAt(x, y, z)
    this.camera.updateMatrixWorld()
    this.pen.showNearby(this.camera)
    this.fog.density = 0.00246 / (1 + Math.max(r - 180, 0) / 355)
  }
  shadows() {
    const [x, z, , distance] = this.pose
    const r = Math.min(585, Math.max(65, distance * 0.87))
    this.sun.position.set(x - 350, 485, z + 295)
    this.sun.target.position.set(x, 0, z)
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
    this.hemi.color.setHex(0xd8ebf6).lerp(new T.Color(0x6c91c6), k)
    this.hemi.groundColor.setHex(0xf2c291).lerp(new T.Color(0x694744), k)
    this.hemi.intensity = 1.49 - 0.52 * k
    this.sun.color.setHex(0xffdfac).lerp(new T.Color(0x97b8ee), k)
    this.sun.intensity = 3.11 - 2.51 * k
    this.fog.color.set('#f8e9ce').lerp(new T.Color('#243557'), k)
  }
  resize() {
    const w = this.canvas.clientWidth || innerWidth,
      h = this.canvas.clientHeight || innerHeight
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75, Math.sqrt(3100000 / (w * h))))
    this.renderer.setSize(w, h, false)
    this.previousNight = -1
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
  }
  private previousView = new T.Matrix4()
  private previousProjection = new T.Matrix4()
  private lastTime = 0
  private previousNight = -1
  draw(now: number) {
    const still = this.still.matches
    const changed =
      this.renderer.shadowMap.needsUpdate ||
      this.previousNight !== this.lights.night.value ||
      !this.previousView.equals(this.camera.matrixWorldInverse) ||
      !this.previousProjection.equals(this.camera.projectionMatrix)
    if (!changed && (still || now - this.lastTime < (this.low ? 40 : 31))) return
    this.lastTime = now
    this.previousNight = this.lights.night.value
    this.previousView.copy(this.camera.matrixWorldInverse)
    this.previousProjection.copy(this.camera.projectionMatrix)
    this.lights.seconds.value = still ? 0 : now * 0.001
    if (this.activity.group.visible) this.activity.update(now * 0.001, this.camera, this.low, still)
    this.renderer.render(this.scene, this.camera)
  }
}
