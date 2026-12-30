import { yieldToRider } from './tang/passing'
import { Crowd, tailor, type Citizen } from './tang/crowd'
import { clothing, silk } from './people'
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
  private crowd?: Crowd
  private citizens: Citizen[] = []
  private body = new T.Object3D()
  private local = new T.Object3D()
  private world = new T.Matrix4()
  private people = clothing()
  private materials = {
    cloth: silk(),
    matte: new T.MeshLambertMaterial({ side: T.DoubleSide }),
    glow: new T.MeshBasicMaterial({ color: 0xffd9a5 }),
    shadow: new T.MeshBasicMaterial({
      transparent: true,
      depthWrite: false,
      opacity: 0.43,
      side: T.DoubleSide,
    }),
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
    if (pen.city.extent && pen.textures) {
      this.offsets = new Float32Array(this.actors.length)
      this.crowd = new Crowd(pen, this.group, this.actors.length)
      this.citizens = this.actors.map((a, i) =>
        tailor(12317 * i + a.kind * 191, a.route.kind === 'attendants', a.k),
      )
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
    for (const [key, geom] of Object.entries(this.people)) {
      const n = ({ oval: 31, sphere: 4, cap: 2, sleeve: 2 } as Record<string, number>)[key] ?? 1
      reserve(
        key,
        geom,
        n * people,
        ['hem', 'tunic', 'sleeve'].includes(key) ? this.materials.cloth : this.materials.matte,
      )
    }
    reserve('block', g.cube, people * 16 + boats * 70)
    reserve('round', g.pole, people * 10 + boats * 6)
    reserve('robe', g.trunk, people * 4 + boats * 2)
    reserve('head', g.crown, people * 9 + boats * 4)
    reserve('hat', g.spire, people + boats)
    reserve('hull', this.hull, boats)
    reserve('lamp', g.leaf, boats * 2, this.materials.glow)
    const shade = this.materials.shadow
    shade.onBeforeCompile = (shader) => {
      shader.vertexShader =
        'varying vec2 footprint;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
        footprint=position.xz;`,
        )
      shader.fragmentShader =
        'varying vec2 footprint;\n' +
        shader.fragmentShader.replace(
          '#include <color_fragment>',
          `#include <color_fragment>
        float f=length(footprint)*2.;
        diffuseColor.a*=1.-smoothstep(.19,1.0,f);`,
        )
    }
    reserve('shadow', g.cube, people * 2, shade)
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
    const capital = this.pen.city.theme === 'capital',
      tang = this.pen.city.theme === 'tang'
    const female = !guard && n % 4 === 1,
      officer = guard || n % 9 === 0
    const coat = guard
      ? capital
        ? '#4b4458'
        : tang
          ? '#813126'
          : '#7b3831'
      : fabric[n % fabric.length]
    const lining = guard ? '#c39b54' : trim[n % trim.length]
    const top = female ? lining : coat
    const q = guard ? 0 : t * 6.21 + a.phase * 71,
      step = guard ? 0 : Math.sin(q),
      breath = Math.sin(t * 1.917 + a.phase * 162)
    const lift = 0.027 * Math.abs(step)
    const collar = lift + 0.003 * breath
    const skin = female ? '#d0a17b' : n % 3 ? '#b98964' : '#c1906d'
    const belt = female ? 1.139 : 1.013,
      hemY = female ? 0.104 : guard ? 0.246 : 0.19
    const tall = belt - hemY
    const swish = step * 0.066,
      lean = guard ? 0 : 0.049
    const b = this.part.bind(this)
    const { x, z, y: ground } = this.body.position
    const g = this.pen.ground
    const aZ = Math.cos(this.body.rotation.y),
      aX = Math.sin(this.body.rotation.y)
    const forward = g.height(x + aX * 0.42, z + aZ * 0.42) ?? ground
    const back = g.height(x - aX * 0.42, z - aZ * 0.42) ?? ground
    const pitch = Math.abs(forward - back) < 0.75 ? -Math.atan2(forward - back, 0.84) : 0
    b('shadow', '#170f09', -0.012, 0.046, 0.01, 1.12, 0.002, 0.922, pitch)
    const sun = this.pen.uniforms.sun.value
    const angle = Math.atan2(-sun.x, -sun.z) - this.body.rotation.y
    const length = Math.min(6.4, 1.64 / Math.max(sun.y, 0.1))
    if (Math.abs(this.body.position.y - 0.1) < 0.06)
      b(
        'shadow',
        '#271c16',
        0.421 * length * Math.sin(angle),
        0.016,
        0.421 * length * Math.cos(angle),
        0.93,
        0.002,
        length * 1.17,
        0,
        angle,
      )
    else if (near) b('shadow', '#1b1812', 0, 0.049, -0.09, 0.74, 0.003, 1.19, pitch)
    b(
      'hem',
      coat,
      0,
      (belt + hemY) / 2 + lift,
      -0.021,
      female ? 0.61 : 0.58,
      tall + 0.02,
      0.588,
      swish,
      -step * 0.079,
    )
    b('tunic', top, 0, 1.238 + collar, 0.023, 0.451, 0.556, 0.306, lean, -0.104 * step)
    b(
      'round',
      female ? '#74392e' : guard ? '#392521' : lining,
      0,
      belt + lift,
      0.011,
      0.402,
      0.078,
      0.319,
    )
    const y = 1.605 + collar
    b('round', skin, 0, y - 0.117, 0.023, 0.114, 0.156, 0.124)
    b(near ? 'face' : 'oval', skin, 0, y, 0.039, 0.186, 0.235, 0.224, -0.033)
    b('sphere', hair, 0, y + 0.049, -0.004, 0.199, 0.185, 0.213)
    b('sphere', hair, 0, y + 0.088, 0.059, 0.189, 0.123, 0.184, 0.094)
    if (officer) {
      if (capital) {
        b('hat', '#27211e', 0, y + 0.144, 0.012, 0.42, 0.096, 0.42)
        b('cap', '#812d20', 0, y + 0.166, 0.012, 0.231, 0.122, 0.241)
        b('oval', '#d39752', 0, y + 0.242, 0.012, 0.038, 0.051, 0.038)
      } else {
        b('cap', hair, 0, y + 0.157, 0.018, 0.237, 0.177, 0.239)
        b('round', '#221e1b', 0, y + 0.101, 0.02, 0.246, 0.059, 0.238)
        for (const s of sides)
          b(
            'oval',
            hair,
            s * (tang ? 0.121 : 0.199),
            y + 0.123,
            -0.073,
            tang ? 0.12 : 0.299,
            0.019,
            0.053,
            0,
            0.24 * s,
            tang ? -0.46 * s : 0.065 * s,
          )
      }
    } else if (n % 3 === 0) {
      b('hat', '#997948', 0, y + 0.167, 0.02, 0.628, 0.193, 0.621, 0.061)
      if (near) b('round', '#b49359', 0, y + 0.086, 0.01, 0.558, 0.021, 0.548, 0.058)
    } else {
      b('sphere', hair, 0, y + 0.15, -0.051, 0.125, 0.114, 0.119)
      if (female && near)
        b('oval', lining, 0.003, y + 0.161, -0.032, 0.289, 0.014, 0.018, 0, 0, 0.248)
      if (capital && !female) b('oval', hair, 0, y - 0.182, -0.134, 0.042, 0.528, 0.043, 0.142)
    }
    if (near) {
      for (const s of sides) {
        b('oval', skin, s * 0.084, y - 0.017, 0.035, 0.031, 0.061, 0.024, -0.15)
        b(
          'oval',
          '#30241f',
          s * 0.031,
          y + 0.004,
          0.14,
          0.029,
          0.008,
          0.008,
          -0.04,
          s * 0.26,
          0.048 * s,
        )
        b('oval', '#1b1715', s * 0.03, y + 0.005, 0.142, 0.011, 0.011, 0.008)
        b('oval', hair, s * 0.037, y + 0.023, 0.139, 0.043, 0.007, 0.009, 0, 0.319 * s, -0.075 * s)
      }
      b('oval', '#8d4c3c', 0, y - 0.058, 0.153, 0.052, 0.009, 0.007)
      if (!female && n % 5 === 0) b('oval', hair, 0, y - 0.113, 0.117, 0.063, 0.102, 0.041, -0.043)
      if (!guard || !capital) {
        b('oval', '#d7c4a1', -0.051, 1.416 + collar, 0.157, 0.045, 0.242, 0.032, 0.28, 0, 0.633)
        b(
          'oval',
          female ? cream : '#c1aa82',
          0.055,
          1.389 + collar,
          0.167,
          0.051,
          0.286,
          0.031,
          0.22,
          0,
          -0.704,
        )
      }
      if (guard) b('block', lining, 0, belt + lift, 0.176, 0.08, 0.051, 0.014)
    }
    for (const s of sides) {
      const forward = step * s,
        up = guard ? 0 : Math.max(0, s * Math.cos(q)),
        knee = up * 0.12
      const feet = 0.052 + up * 0.095
      b(
        'oval',
        boot,
        s * 0.103,
        feet,
        0.26 * forward + 0.053,
        0.115,
        0.103,
        0.268,
        -forward * 0.207 + up * 0.247,
      )
      b(
        'oval',
        boot,
        s * 0.102,
        feet + 0.17,
        0.211 * forward + knee * 0.4,
        0.132,
        0.392,
        0.153,
        -forward * 0.328 - knee,
      )
      const arm = guard ? (s === 1 ? -0.53 : -0.31) : forward * 0.389
      const waistZ = guard ? (s === 1 ? 0.153 : 0.1) : 0.012 - forward * 0.119
      b('sleeve', top, 0.231 * s, 1.18 + collar, waistZ, 0.19, 0.537, 0.276, arm, 0, s * 0.128)
      if (near) {
        b(
          'oval',
          top,
          0.251 * s,
          1.021 + collar,
          waistZ + 0.105 - Math.sin(arm) * 0.18,
          0.163,
          0.296,
          0.312,
          0.59 + arm * 0.7,
        )
        b(
          'oval',
          skin,
          0.258 * s,
          0.995 + collar,
          waistZ + 0.215 - Math.sin(arm) * 0.186,
          0.076,
          0.118,
          0.099,
          1 + arm,
        )
      }
    }
    if (guard) {
      b('round', timber, 0.276, 1.32, 0.414, 0.043, 2.62, 0.043)
      b('spear', '#8c8373', 0.276, 2.741, 0.414, 0.084, 0.265, 0.079)
      b('robe', '#792b1c', 0.276, 2.48, 0.414, 0.099, 0.23, 0.114)
    } else if (n % 5 === 2 && near) {
      b('round', '#95643b', 0, 1.063 + lift, -0.268, 0.407, 0.478, 0.282)
      for (let j = 0; j < 5; j++)
        b('round', straw, 0, 0.842 + 0.114 * j + lift, -0.268, 0.421, 0.023, 0.291)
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
  cue(id: string, start: number) {
    this.time = -Infinity
    if (id === 'street') this.crowd?.caravan?.crossStreet()
    if (id === 'horses' && this.crowd) return this.crowd.riders.timeAtBridge()
    return start
  }
  private frustum = new T.Frustum()
  private box = new T.Sphere()
  update(t: number, camera: T.Camera, low: boolean, still: boolean) {
    if (!still && t >= this.time && t - this.time < (low ? 1 / 26 : 1 / 52)) return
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
    for (const [index, a] of this.actors.entries()) {
      const { route } = a
      const boat = route.kind === 'skiff' || route.kind === 'sail'
      const { x, z, yaw } = track(route, clock * a.speed + a.phase)
      // Do the cheap plan-distance check before querying distant bridges.
      const limit = boat ? 590 : low ? 282 : 404
      if (Math.abs(x - camera.position.x) > limit || Math.abs(z - camera.position.z) > limit)
        continue
      const y = boat ? 0.155 : this.pen.ground.height(x, z)
      if (y === null || (boat && !this.pen.ground.wet(x, z))) continue
      this.box.radius = boat ? 18 : 4
      this.box.center.set(x, y + 1, z)
      const distSq = camera.position.distanceToSquared(this.box.center)
      if (distSq > limit ** 2 || !this.frustum.intersectsSphere(this.box)) continue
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
        let heading = yaw
        if (this.crowd && route.kind === 'walk') {
          if (distSq < 24 ** 2 && Math.abs(y - camera.position.y) < 3.25) {
            const prev = this.offsets[index]
            const avoid = yieldToRider(
              x - camera.position.x,
              z - camera.position.z,
              yaw,
              vx,
              vz,
              prev,
              continuous ? dt : 0,
            )
            const ax = x + avoid * Math.cos(yaw),
              az = z - avoid * Math.sin(yaw)
            if (this.pen.ground.canStep(ax, az, y)) {
              px = ax
              pz = az
              this.offsets[index] = avoid
              if (continuous) heading += Math.atan2(avoid - prev, 1.46 * dt) * 0.587
            } else this.offsets[index] = 0
          } else this.offsets[index] = 0
        } else if (distSq < 34 && route.kind === 'walk') {
          const dx = x - camera.position.x,
            dz = z - camera.position.z
          const push = Math.max(0, 1.726 - Math.hypot(dx, dz) * 0.425)
          const side = (dx * Math.cos(yaw) - dz * Math.sin(yaw) >= 0 ? 1 : -1) * push
          px += side * Math.cos(yaw)
          pz -= side * Math.sin(yaw)
          if (!this.pen.ground.canStep(px, pz, y)) {
            px = x
            pz = z
          }
        }
        if (this.crowd) {
          if (route.kind === 'walk' && this.crowd.caravan) {
            const side = this.crowd.caravan.clear(px, pz)
            if (this.pen.ground.canStep(side.x, side.z, y)) {
              px = side.x
              pz = side.z
            }
          }
          if (route.kind === 'walk') {
            const side = this.crowd.riders.sidestep(px, pz)
            if (this.pen.ground.canStep(side.x, side.z, y)) {
              px = side.x
              pz = side.z
            }
          }
          const person = this.citizens[index]
          this.crowd.place(
            person,
            px,
            this.pen.ground.height(px, pz) ?? y,
            pz,
            heading,
            distSq,
            route.kind === 'attendants' ? 1 : 0,
            low,
          )
          continue
        }
        this.base(px, this.pen.ground.height(px, pz) ?? y, pz, yaw, a.k)
        this.walker(a, clock, distSq < 95 * 95)
      }
    }
    const [X, Z] = this.pen.city.home
    this.crowd?.finish(camera, this.frustum, low)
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
    for (const g of Object.values(this.people)) g.dispose()
    this.hull.dispose()
    this.group.clear()
  }
}
