import * as T from 'three'
import type { Pen } from '../pen'
import { courser, coat, stride } from './courser'
import { randomSource } from '../geometry'

type Course = { x: number; from: number; to: number; r: number; speed: number; spacing: number }
// Loops on opposite sides of a street. Turn well before the gate thresholds.
// The outer Zhuque tracks centre on the two outer bridges. No riders are
// routed through the imperial halls or over a wall.
export const rides: Course[] = [
  { x: 0, from: 498, to: 5371, r: 34, speed: 1.58, spacing: 148 },
  { x: 0, from: 1736, to: 5325, r: 8.6, speed: 1.396, spacing: 183 },
  { x: 2110, from: -3136, to: -1547, r: 21.4, speed: 1.539, spacing: 146 },
  { x: -1460, from: -3011, to: 5382, r: 19.3, speed: 1.623, spacing: 186 },
  { x: 1460, from: -3003, to: 5365, r: 21.4, speed: 1.479, spacing: 165 },
]
export function courseAt({ x, from, to, r }: Course, distance: number) {
  const length = to - from,
    arc = r * Math.PI,
    total = 2 * (length + arc)
  const t = ((distance % total) + total) % total
  if (t < length) return { x: x + r, z: from + t, yaw: 0 }
  if (t < length + arc) {
    const a = (t - length) / r
    return { x: x + r * Math.cos(a), z: to + r * Math.sin(a), yaw: -a }
  }
  if (t < 2 * length + arc) return { x: x - r, z: to - (t - length - arc), yaw: Math.PI }
  const a = (t - 2 * length - arc) / r
  return { x: x - r * Math.cos(a), z: from - r * Math.sin(a), yaw: Math.PI - a }
}

const hues = [
  [0.754, 0.612, 0.528],
  [0.35, 0.286, 0.253],
  [0.228, 0.241, 0.27],
  [1.45, 1.725, 2.37],
  [1.08, 0.713, 0.588],
  [0.533, 0.314, 0.263],
]
function traffic() {
  const groups: { track: Course; offset: number; style: number; scale: number; phase: number }[] =
    []
  const rand = randomSource(6129)
  for (const c of rides) {
    const len = 2 * (c.to - c.from + Math.PI * c.r)
    const n = Math.max(1, Math.round(len / c.spacing))
    for (let i = 0; i < n; i++) {
      const start = ((i + 0.097 + 0.44 * rand()) * len) / n
      const group = rand() < 0.583 ? 1 : rand() < 0.791 ? 2 : 3
      for (let j = 0; j < group; j++) {
        const scale = 0.921 + 0.093 * rand()
        groups.push({
          track: c,
          offset: start - j * 4.18,
          style: Math.floor(rand() * 18),
          scale,
          phase: rand() * 6.28,
        })
      }
    }
  }
  return groups
}

export class Riders {
  private depth = new T.MeshDepthMaterial({ side: T.DoubleSide, depthPacking: T.RGBADepthPacking })
  private groups = traffic()
  private shape
  private rider = new T.Object3D()
  private heads = new T.Sphere()
  private mat: T.MeshStandardMaterial
  private visible: { x: number; z: number; yaw: number }[] = []
  get count() {
    return this.groups.length
  }
  // Start the shot on the existing east-bridge pair, preserving the whole
  // procession, its separation, its ground speed and the four-beat gait.
  timeAtBridge() {
    const entry = this.groups.find(
      (a, i, g) =>
        a.track === rides[0] &&
        a.offset < 1100 &&
        i > 0 &&
        Math.abs(g[i - 1].offset - a.offset - 4.18) < 0.01,
    )
    return entry ? (1653.75 - entry.track.from - entry.offset) / entry.track.speed : 0
  }
  constructor(
    private pen: Pen,
    root: T.Group,
  ) {
    this.mat = coat(pen)
    this.depth.onBeforeCompile = (s) => {
      s.vertexShader =
        stride +
        s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed=stepHorse(position);')
    }
    this.shape = [true, false].map((close) => {
      const g = courser(close)
      const gait = new T.InstancedBufferAttribute(new Float32Array(4 * this.count), 4)
      g.setAttribute('gait', gait)
      const mesh = new T.InstancedMesh(g, this.mat, this.count)
      mesh.name = close ? '马具与缰绳' : '大道骑队'
      mesh.count = 0
      mesh.castShadow = true
      mesh.receiveShadow = true
      mesh.frustumCulled = false
      mesh.customDepthMaterial = this.depth
      root.add(mesh)
      return { mesh, gait }
    })
  }
  update(
    clock: number,
    camera: T.Camera,
    low: boolean,
    view: T.Frustum,
    draw: (
      style: number,
      x: number,
      y: number,
      z: number,
      yaw: number,
      distance: number,
      phase: number,
      k: number,
    ) => void,
  ) {
    this.visible.length = 0
    const pos = camera.position
    for (const { mesh } of this.shape) mesh.count = 0
    const range = low ? 313 : 437
    const o = this.rider
    this.heads.radius = 2.2
    for (const { track, offset, style, scale, phase } of this.groups) {
      if (Math.abs(pos.x - track.x) > range + track.r) continue
      const distance = clock * track.speed
      let { x, z, yaw } = courseAt(track, distance + offset)
      if (Math.abs(z - pos.z) > range) continue
      const dx = pos.x - x,
        dz = pos.z - z,
        c = Math.cos(yaw),
        s = Math.sin(yaw)
      if (dx * dx + dz * dz < 81) {
        const offset = dx * c - dz * s
        const avoid =
          (offset < 0 ? 1 : -1) *
          (1 - T.MathUtils.smoothstep(Math.abs(dx * s + dz * c), 1.3, 8.1)) *
          Math.max(0, 1.24 - Math.abs(offset))
        x += avoid * c
        z -= avoid * s
      }
      const y = this.pen.ground.height(x, z)
      if (y === null) continue
      const ds = pos.distanceToSquared(this.heads.center.set(x, y + 1.2, z))
      if (ds > range * range || !view.intersectsSphere(this.heads)) continue
      this.visible.push({ x, z, yaw })
      const a = phase + (distance / (1.72 * scale)) * Math.PI * 2
      const { mesh, gait } = this.shape[ds < (low ? 22 : 36) ** 2 ? 0 : 1]
      o.position.set(x, y - 0.024, z)
      o.rotation.set(0, yaw, 0)
      o.scale.setScalar(scale)
      o.updateMatrix()
      const j = mesh.count++,
        h = hues[style % hues.length]
      mesh.setMatrixAt(j, o.matrix)
      gait.setXYZW(j, h[0], h[1], h[2], a)
      draw(style, x, y, z, yaw, ds, a, scale)
    }
    for (const { mesh, gait } of this.shape) {
      mesh.visible = mesh.count > 0
      if (!mesh.count) continue
      gait.needsUpdate = true
      mesh.instanceMatrix.needsUpdate = true
    }
  }
  sidestep(x: number, z: number) {
    for (const p of this.visible) {
      const dx = x - p.x,
        dz = z - p.z
      if (Math.abs(dx) > 2 || Math.abs(dz) > 2) continue
      const c = Math.cos(p.yaw),
        s = Math.sin(p.yaw),
        l = dx * c - dz * s
      const weight = 1 - T.MathUtils.smoothstep(Math.abs(dx * s + dz * c), 1, 2)
      const d = (l > 0 ? 1 : -1) * Math.max(0, 1.04 - Math.abs(l)) * weight
      x += d * c
      z -= d * s
    }
    return { x, z }
  }
  dispose() {
    for (const { mesh } of this.shape) {
      mesh.dispose()
      mesh.geometry.dispose()
    }
    this.depth.dispose()
    this.mat.dispose()
  }
}
