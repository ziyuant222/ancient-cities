import type { Traffic } from '../people/itinerary'
import * as T from 'three'
import { Surface as S, type XYZ, coating } from './joinery'
import { randomSource } from '../geometry'
import type { Pen } from '../pen'
import type { Location } from './fixtures'

import { Animal, through } from './animal'
const tau = 2 * Math.PI,
  sides = [-1, 1]
const coat = '#ab8256',
  mane = '#775234',
  face = '#b68b5b',
  knee = '#724929',
  nose = '#614530'
const leather = '#613323',
  brass = '#d49848',
  rope = '#bc905f',
  umber = '#865633',
  felt = '#813424'
const two = Math.PI * 2

const pelt = S.Hair
function flock(
  b: Animal,
  point: (u: number, v: number) => XYZ,
  n: number,
  L: number,
  tone: string,
  seed: number,
  slope = 0,
) {
  const rand = randomSource(seed)
  for (let i = 0; i < n; i++) {
    const u = rand(),
      v = rand(),
      [x, y, z] = point(u, v)
    const w = 0.008 + 0.022 * rand(),
      d = L * (0.147 + 0.853 * rand())
    const s = Math.sign(x),
      k = rand() - 0.5
    b.quad(
      [x, y, z - w],
      [x, y + 0.014, z + w],
      [x + s * w * 0.68, y - d, z + k * 0.051],
      [x + s * w * 0.724, y - d * 0.841, z + k * 0.053 - w * 0.19],
      tone,
      pelt,
      0.56 + 0.514 * rand(),
    )
  }
}
function body(b: Animal) {
  const back = through([
    [-1.06, 0.016, 1.336, 1.16],
    [-1.017, 0.166, 1.548, 1.061],
    [-0.871, 0.296, 1.723, 0.931],
    [-0.697, 0.337, 1.85, 1.128],
    [-0.424, 0.359, 2.108, 1.069],
    [-0.272, 0.38, 2.164, 0.998],
    [-0.118, 0.403, 2.103, 0.922],
    [0.038, 0.416, 1.869, 0.907],
    [0.178, 0.401, 1.963, 0.921],
    [0.312, 0.397, 2.119, 0.941],
    [0.414, 0.376, 2.128, 0.97],
    [0.544, 0.347, 2.023, 0.943],
    [0.674, 0.318, 1.819, 0.968],
    [0.77, 0.265, 1.561, 1.06],
    [0.927, 0.183, 1.393, 1.119],
    [1.047, 0.019, 1.282, 1.25],
  ])
  const section = (u: number, v: number): XYZ => {
    const [z, r, top, belly] = back(v),
      t = u * tau,
      up = (1 + Math.cos(t)) * 0.5
    const tuck = Math.max(0, up - 0.715)
    const ripple = 0.007 * Math.sin(v * 67 + Math.sin(8 * t)) + 0.005 * Math.sin(t * 19 + v * 8)
    return [
      (r * (1 - 0.5 * tuck * 2.86) + ripple) * Math.sin(t),
      belly + (top - belly) * up + ripple * 0.51,
      z,
    ]
  }
  b.grid(
    44,
    65,
    section,
    coat,
    pelt,
    (u, v) => 0.8 + 0.18 * Math.cos(u * tau) + 0.047 * Math.sin(28 * v),
  )
  flock(b, section, 1556, 0.079, '#bb9365', 627)
  for (const side of sides) {
    const crest = side < 0 ? 0.331 : 0.63
    const wool = (u: number, v: number): XYZ => section((u - 0.5) * 0.162, crest + (v - 0.5) * 0.19)
    flock(b, wool, 397, 0.133, mane, 1763 + side)
  }
  // Tail, switch and longer guard hair below the throat.
  const tail = through([
    [1.527, -0.938, 0.036, 0.043],
    [1.327, -1.083, 0.047, 0.049],
    [1.083, -1.123, 0.033, 0.034],
    [0.888, -1.132, 0.023, 0.025],
    [0.738, -1.165, 0.045, 0.052],
    [0.558, -1.234, 0.014, 0.015],
  ])
  b.grid(
    13,
    19,
    (u, v) => {
      const [h, z, r, d] = tail(v)
      return [r * Math.sin(tau * u), h, z + d * Math.cos(tau * u)]
    },
    mane,
    pelt,
  )
  b.mark(0)
}
function neck(b: Animal) {
  const cut = through([
    [0.573, 1.376, 0.278, 0.343],
    [0.831, 1.286, 0.284, 0.359],
    [1.079, 1.263, 0.258, 0.308],
    [1.245, 1.349, 0.227, 0.228],
    [1.342, 1.618, 0.197, 0.24],
    [1.366, 1.793, 0.169, 0.194],
    [1.411, 1.884, 0.139, 0.139],
    [1.483, 1.899, 0.112, 0.106],
  ])
  const point = (u: number, v: number): XYZ => {
    const t = u * tau,
      [z, y, r, d] = cut(v)
    const [z1, h1] = cut(Math.max(0, v - 0.009)),
      [z2, h2] = cut(Math.min(1, v + 0.009))
    const phi = Math.atan2(h2 - h1, z2 - z1),
      f = 0.006 * Math.sin(23 * t - 7 * v)
    return [
      (r + f) * Math.sin(t),
      y + (d + f) * Math.cos(t) * Math.cos(phi),
      z - (d + f) * Math.cos(t) * Math.sin(phi),
    ]
  }
  b.grid(31, 41, point, coat, pelt, (u, v) => 0.911 + 0.147 * Math.cos(u * tau) - 0.113 * v)
  flock(b, point, 988, 0.147, '#b0895e', 103)
  flock(b, (u, v) => point(0.341 + 0.318 * u, 0.311 + 0.581 * v), 716, 0.186, mane, 758)
  b.grid(
    28,
    3,
    (u, v) => {
      const [x, y, z] = point(u, 0.523 + 0.033 * v)
      return [x * 1.053, y + (y - 1.447) * 0.045, z + (z - 1.26) * 0.069]
    },
    leather,
    S.Leather,
  )
  b.lathe(
    0,
    1.134,
    1.544,
    [
      [-0.064, 0.045],
      [-0.038, 0.03],
      [0.01, 0.025],
      [0.039, 0.01],
    ],
    brass,
    S.Brass,
    12,
  )
  b.beam([0, 1.179, 1.544], [0, 1.37, 1.434], 0.012, leather, S.Wood, true)
  b.mark(5)
  const head = through([
    [1.257, 1.878, 0.042, 0.054],
    [1.333, 1.921, 0.123, 0.134],
    [1.471, 1.901, 0.147, 0.155],
    [1.548, 1.887, 0.136, 0.147],
    [1.612, 1.868, 0.109, 0.106],
    [1.7, 1.826, 0.085, 0.071],
    [1.793, 1.795, 0.074, 0.088],
    [1.848, 1.801, 0.06, 0.065],
    [1.887, 1.784, 0.01, 0.014],
  ])
  const muzzle = (u: number, v: number): XYZ => {
    const [z, h, w, d] = head(v),
      a = u * tau
    return [w * Math.sin(a), h + d * Math.cos(a), z]
  }
  b.grid(23, 39, muzzle, face, pelt, (u, v) => 0.916 + 0.204 * Math.cos(u * tau) - 0.287 * v ** 3)
  flock(b, (u, v) => muzzle(u, 0.117 + v * 0.311), 365, 0.07, mane, 264)
  for (const dir of sides) {
    const ear = (u: number, v: number): XYZ => [
      dir * (0.098 + 0.064 * v + 0.032 * Math.sin(u * tau) * Math.sin(v * 3.136)),
      1.965 + v * 0.137 + 0.022 * Math.cos(u * tau),
      1.377 - 0.092 * v + 0.028 * Math.sin(v * pi) * Math.cos(u * tau),
    ]
    b.grid(13, 8, ear, face, pelt)
    b.grid(9, 8, (u, v) => ear(u * 0.5 + 0.75, 0.18 + 0.7 * v), '#5c3b2a', pelt)
    b.ball(dir * 0.134, 1.926, 1.559, 0.045, 0.042, 0.047, '#342019', S.Ceramic)
    b.ball(dir * 0.15, 1.928, 1.565, 0.021, 0.026, 0.032, '#16100c', S.Ceramic)
    b.ball(dir * 0.155, 1.936, 1.576, 0.005, 0.006, 0.005, '#ffe4b3')
    b.grid(
      11,
      4,
      (u, v) => [
        dir * (0.144 + Math.sin(pi * u) * 0.018),
        1.928 + 0.021 * Math.sin(u * pi) + 0.007 * v,
        1.532 + u * 0.056,
      ],
      mane,
      pelt,
    )
    for (let j = 0; j < 8; j++)
      b.beam(
        [dir * 0.152, 1.944, 1.544 + 0.004 * j],
        [dir * 0.169, 1.95 + 0.002 * Math.sin(j), 1.544 + 0.004 * j],
        0.002,
        '#291812',
      )
    b.ball(dir * 0.05, 1.838, 1.849, 0.023, 0.019, 0.048, '#36241c', S.Leather)
    b.ball(dir * 0.036, 1.771, 1.845, 0.092, 0.079, 0.092, nose, pelt)
    b.beam([dir * 0.082, 1.782, 1.711], [dir * 0.073, 1.739, 1.861], 0.008, '#261b12')
    b.beam([dir * 0.152, 1.86, 1.533], [dir * 0.106, 1.824, 1.717], 0.019, leather, S.Wood, true)
    b.beam([dir * 0.152, 1.86, 1.533], [dir * 0.129, 2.026, 1.399], 0.019, leather, S.Wood, true)
    b.ball(dir * 0.111, 1.831, 1.721, 0.036, 0.042, 0.045, brass, S.Brass)
  }
  b.ball(0, 1.726, 1.774, 0.148, 0.053, 0.186, '#957455', pelt)
  b.grid(
    18,
    3,
    (u, v) => [0.098 * Math.sin(u * tau), 1.825 + Math.cos(tau * u) * 0.09, 1.71 + 0.032 * v],
    leather,
    S.Leather,
  )
  b.mark(6)
}
const pi = Math.PI
function limb(b: Animal, dir: number, front: boolean) {
  const center = dir * (front ? 0.173 : 0.177)
  const path = through(
    front
      ? [
          [0.044, 0.651, 0.068, 0.084],
          [0.132, 0.614, 0.044, 0.041],
          [0.197, 0.593, 0.053, 0.058],
          [0.31, 0.574, 0.045, 0.044],
          [0.474, 0.542, 0.053, 0.054],
          [0.523, 0.534, 0.077, 0.072],
          [0.597, 0.527, 0.077, 0.089],
          [0.677, 0.531, 0.066, 0.061],
          [0.847, 0.556, 0.091, 0.088],
          [1.029, 0.58, 0.134, 0.132],
          [1.222, 0.598, 0.173, 0.209],
          [1.417, 0.583, 0.158, 0.227],
          [1.634, 0.54, 0.093, 0.118],
          [1.706, 0.517, 0.02, 0.069],
        ]
      : [
          [0.043, -0.793, 0.063, 0.076],
          [0.119, -0.811, 0.044, 0.047],
          [0.162, -0.847, 0.054, 0.056],
          [0.314, -0.897, 0.054, 0.049],
          [0.486, -0.952, 0.062, 0.057],
          [0.547, -0.969, 0.079, 0.087],
          [0.61, -0.961, 0.09, 0.087],
          [0.682, -0.913, 0.085, 0.072],
          [0.918, -0.814, 0.126, 0.142],
          [1.114, -0.766, 0.161, 0.217],
          [1.261, -0.714, 0.171, 0.262],
          [1.417, -0.678, 0.162, 0.237],
          [1.531, -0.67, 0.123, 0.172],
          [1.604, -0.66, 0.049, 0.09],
        ],
  )
  const point = (u: number, v: number): XYZ => {
    const [h, z, w, d] = path(v)
    return [center + w * Math.sin(u * tau), h, z + d * Math.cos(u * tau)]
  }
  b.grid(
    18,
    36,
    point,
    front ? '#98724a' : '#9a724b',
    pelt,
    (u, v) => 0.65 + 0.439 * v + 0.076 * Math.sin(19 * v),
  )
  flock(b, (u, v) => point(u, 0.552 + 0.346 * v), 268, 0.088, mane, dir * 2 + Number(front))
  // Broad paired toes and a flexible pad instead of equine hooves.
  const foot = front ? 0.66 : -0.779
  for (const s of sides) {
    const pad = through([
      [-0.097, 0.044, 0.018, 0.023],
      [-0.033, 0.066, 0.051, 0.059],
      [0.043, 0.063, 0.047, 0.044],
      [0.122, 0.045, 0.046, 0.036],
      [0.15, 0.035, 0.009, 0.02],
    ])
    b.grid(
      11,
      10,
      (u, v) => {
        const [z, h, w, d] = pad(v)
        return [
          center + s * (0.027 + 0.014 * v) + w * Math.sin(tau * u),
          h + d * Math.cos(tau * u),
          foot + z,
        ]
      },
      knee,
      pelt,
    )
    b.ball(center + s * 0.042, 0.053, foot + 0.128, 0.052, 0.034, 0.054, '#493528', S.Leather)
  }
  b.mark((front ? 1 : 3) + Number(dir === -1))
}
function saddle(b: Animal) {
  for (const dir of sides) {
    b.grid(
      28,
      21,
      (u, v) => {
        const theta = 2.88 * v - 1.268
        return [
          dir * (0.43 + 0.012 * Math.sin(u * 31)) * Math.cos(0.47 * theta),
          1.809 - 0.709 * v + 0.026 * Math.sin(u * 13),
          0.82 * (u - 0.5) + 0.014 * Math.cos(v * 9.31),
        ]
      },
      felt,
      S.Brocade,
    )
    for (const y of [1.176, 1.217])
      b.beam([dir * 0.377, y, -0.395], [dir * 0.377, y, 0.407], 0.021, brass, S.Linen)
    for (const z of [-0.284, 0.318])
      b.beam([dir * 0.402, 1.239, z], [dir * 0.363, 1.88, z], 0.043, leather)
    b.beam([dir * 0.381, 1.814, -0.493], [dir * 0.381, 1.802, 0.536], 0.052, umber, S.Wood, true)
    for (let i = 0; i < 2; i++) {
      const z = (i - 0.5) * 0.383
      const side = through([
        [1.19, 0.462, 0.017, 0.087],
        [1.236, 0.468, 0.131, 0.163],
        [1.402, 0.472, 0.144, 0.187],
        [1.512, 0.468, 0.121, 0.18],
        [1.573, 0.471, 0.092, 0.136],
        [1.623, 0.448, 0.012, 0.061],
      ])
      b.grid(
        22,
        11,
        (u, v) => {
          const [y, x, w, d] = side(v)
          return [dir * (x + w * Math.sin(u * tau)), y, z + d * Math.cos(u * tau)]
        },
        i ? '#88613f' : '#804827',
        S.Leather,
      )
      b.grid(
        16,
        9,
        (u, v) => [
          dir * (0.529 + 0.092 * Math.sin(v * 2.145)),
          1.595 - v * 0.198 + 0.046 * (u - 0.5) ** 2,
          z + 0.294 * (u - 0.5),
        ],
        '#734029',
        S.Leather,
      )
      b.ball(dir * 0.611, 1.438, z, 0.029, 0.051, 0.054, brass, S.Brass)
      b.beam([dir * 0.47, 1.601, z], [dir * 0.337, 1.894, 0.023], 0.026, rope, S.Bamboo, true)
    }
    for (let j = 0; j < 3; j++) {
      const y = 1.521 + 0.102 * j
      b.beam(
        [dir * 0.451, y, -0.447],
        [dir * 0.451, y, 0.479],
        0.119,
        j === 0 ? '#803630' : j === 1 ? '#304957' : '#bd8639',
        S.Brocade,
        true,
      )
    }
    for (const t of [-0.19, 0.19])
      b.beam([dir * 0.496, 1.413, t], [dir * 0.511, 1.817, t], 0.021, rope, S.Bamboo, true)
    b.lathe(
      dir * 0.485,
      1.098,
      0.438,
      [
        [0, 0.086],
        [0.058, 0.115],
        [0.192, 0.106],
        [0.255, 0.054],
        [0.311, 0.035],
        [0.327, 0.047],
        [0.34, 0.048],
      ],
      '#6c8e82',
      S.Ceramic,
      16,
    )
    b.beam([dir * 0.481, 1.386, 0.429], [dir * 0.404, 1.751, 0.307], 0.017, rope, S.Bamboo)
  }
  b.mark(0)
}
function build() {
  const b = new Animal()
  body(b)
  neck(b)
  for (const dir of sides) for (const front of [true, false]) limb(b, dir, front)
  saddle(b)
  return b.skin()
}
const pace = `
 attribute float joint;
 attribute vec2 gaitTime;
 vec3 pace(vec3 p){
   float a=gaitTime.x;
   float walk=gaitTime.y;
   float sway=sin(a-.31)*walk;
   float bob=-.034*cos(2.*a)*walk+.008*sin(1.314*a);
   // The two legs on the same side advance together, offset slightly
   // at the shoulder and haunch. During stance a pad moves backwards
   // relative to the load, almost exactly cancelling world motion.
   float wt=smoothstep(.15,1.24,p.y);
   if(joint>0.&&joint<4.5){
     float side=mod(joint,2.)>.5?0.:3.141593;
     float phase=a+side+(joint>2.5?.26:0.);
     float t=fract(phase/6.2831853);
     float stance=.59;
     float s=clamp((t-stance)/(1.-stance),0.,1.);
     float foot=t<stance?.5-t/stance:smoothstep(.0,1.,s)-.5;
     float lift=sin(s*3.14159265)*walk;
     float knee=1.-smoothstep(.031,.57,abs(p.y-.539));
     p.z+=(1.-wt)*foot*.756*walk+knee*(joint>2.5?-.118:.165)*lift;
     p.y+=.153*lift*(1.-wt);
   }
   float head=smoothstep(1.26,1.94,p.y);
   if(joint==5.||joint==6.){
     float breathe=.091*sin(.801*a);
     p.x+=head*(breathe+.043*sway);
     p.y+=head*(.033*cos(.811*a)+.086*walk*sin(a+.91));
     p.z+=breathe*head*.43;
   }
   p.x+=.059*sway*wt;
   p.y+=bob*wt;
   return p;
 }
`
function fur(p: Pen) {
  const m = coating(p),
    coat = m.onBeforeCompile.bind(m)
  m.customProgramCacheKey = () => 'two-humps-1'
  m.onBeforeCompile = (s, r) => {
    coat(s, r)
    s.vertexShader =
      pace + s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed=pace(position);')
    s.fragmentShader = s.fragmentShader.replace(
      'diffuseColor.rgb=tint;',
      `
   if(finishType==17.){
    vec2 lay=vec2(unit.x*1.4+unit.z,unit.y);
    float curls=cloud(lay*vec2(186.,96.));
    float grain=cloud(lay*vec2(441.,56.)+curls*1.4);
    float patches=cloud(lay*8.2);
    tint*=.48+.31*curls+.31*grain+.47*patches;
    tint*=mix(.761,1.,smoothstep(.035,.56,unit.y));
    lift=.0025*grain+.003*curls;
    polish=.893;
   }
   if(finishType==20.){tint*=.838+.23*cloud(panel*13.);polish=.529;}
   diffuseColor.rgb=tint;
  `,
    )
  }
  return m
}

const pathWidth = 114,
  r = 3.93,
  cross = 2 * pathWidth
// East-west circuit about the northeast crossroads. Round turns have
// constant speed, so the leading rope stays taut even at the two ends.
function caravanPath(distance: number, Y: number): Location {
  const arc = pi * r
  const t = (distance + 2 * (cross + arc)) % (2 * (cross + arc))
  const x = -2955,
    z = 844
  if (t < cross) return { x: x - pathWidth + t, y: Y, z: z - r, a: pi / 2 }
  if (t < cross + arc) {
    const phi = (t - cross) / r
    return { x: x + pathWidth + r * Math.sin(phi), y: Y, z: z - r * Math.cos(phi), a: pi / 2 - phi }
  }
  if (t < 2 * cross + arc)
    return { x: x + pathWidth - (t - cross - arc), y: Y, z: z + r, a: -pi / 2 }
  const phi = (t - 2 * cross - arc) / r
  return { x: x - pathWidth - r * Math.sin(phi), y: Y, z: z + r * Math.cos(phi), a: -pi / 2 - phi }
}

export class Caravan {
  private shape = build()
  private time = new T.InstancedBufferAttribute(new Float32Array(8), 2)
  private mesh: T.InstancedMesh<T.BufferGeometry, T.MeshStandardMaterial>
  private obj = new T.Object3D()
  private guide = new T.InstancedMesh(
    new T.CylinderGeometry(0.009, 0.009, 1, 5),
    new T.MeshStandardMaterial({ color: '#a67e50', roughness: 0.9 }),
    4 * 13,
  )
  private depth = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking })
  private floor: number
  readonly traffic: Traffic[] = []
  private front?: XYZ
  private prior: number | undefined
  private elapsed = 0
  private cable(from: XYZ, to: XYZ) {
    const start = new T.Vector3(...from),
      end = new T.Vector3(...to),
      up = new T.Vector3(0, 1, 0)
    const a = start.clone(),
      o = this.obj
    for (let i = 1; i <= 13; i++) {
      const u = i / 13,
        b = start.clone().lerp(end, u)
      b.y -= 0.249 * Math.sin(u * pi)
      o.position.copy(a).lerp(b, 0.5)
      o.scale.set(1, b.distanceTo(a) + 0.009, 1)
      o.quaternion.setFromUnitVectors(up, b.clone().sub(a).normalize())
      o.updateMatrix()
      this.guide.setMatrixAt(this.guide.count++, o.matrix)
      a.copy(b)
    }
  }
  constructor(
    private p: Pen,
    root: T.Group,
  ) {
    this.floor = p.ground.elevation(-2955, 844) + 0.067
    this.shape.setAttribute('gaitTime', this.time)
    this.mesh = new T.InstancedMesh(this.shape, fur(p), 4)
    this.mesh.frustumCulled = false
    this.mesh.castShadow = true
    this.mesh.receiveShadow = true
    this.mesh.name = '西市驼队'
    this.mesh.setColorAt(0, new T.Color('#f8e4c8'))
    this.mesh.setColorAt(1, new T.Color('#e1b890'))
    this.mesh.setColorAt(2, new T.Color('#ce9c77'))
    this.mesh.setColorAt(3, new T.Color('#fff1d6'))
    this.depth.onBeforeCompile = (s) => {
      s.vertexShader =
        pace + s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed=pace(position);')
    }
    this.mesh.customDepthMaterial = this.depth
    this.guide.frustumCulled = false
    root.add(this.mesh, this.guide)
  }
  crossStreet() {
    this.elapsed = 1.22
    this.prior = undefined
  }
  update(
    clock: number,
    camera: T.Camera,
    guide: (o: Location) => void,
    contact: (o: Location, k: number, angle: number, still: boolean) => void,
  ) {
    if (this.prior !== undefined) this.elapsed += Math.min(0.2, Math.max(0, clock - this.prior))
    this.prior = clock
    const pos = camera.position
    this.traffic.length = 0
    const enabled =
      (this.mesh.visible =
      this.guide.visible =
        Math.abs(pos.x + 2955) < 248 && Math.abs(pos.z - 844) < 181 && pos.y < 151)
    if (!enabled) return
    this.guide.count = 0
    const d = pathWidth + 2.91 + this.elapsed * 1.029
    const leader = caravanPath(d + 2.88, this.floor)
    guide(leader)
    let tie: XYZ = [
      leader.x - 0.28 * Math.cos(leader.a),
      this.floor + 1.044,
      leader.z + 0.28 * Math.sin(leader.a),
    ]
    const models = [
      caravanPath(d, this.floor),
      caravanPath(d - 3.95, this.floor),
      caravanPath(d - 7.94, this.floor),
      { x: -2949.274, y: this.floor, z: 881.8, a: pi - 0.1 },
    ]
    this.mesh.count = models.length
    for (const [index, o] of models.entries()) {
      const k = [1, 0.923, 0.984, 1.034][index],
        standing = index === 3
      this.obj.position.set(o.x, o.y, o.z)
      this.obj.rotation.set(0, o.a, 0)
      this.obj.scale.setScalar(k)
      this.obj.updateMatrix()
      this.mesh.setMatrixAt(index, this.obj.matrix)
      const phase = this.elapsed * (standing ? 1.511 : 5.02) + index * 2.31
      this.time.setXY(index, phase, standing ? 0 : 1)
      contact(o, k, phase, standing)
      const sn = Math.sin(o.a),
        cs = Math.cos(o.a)
      const nose: XYZ = [o.x + 1.74 * sn * k, o.y + 1.826 * k, o.z + 1.74 * cs * k]
      if (!standing) {
        if (index === 0) this.front = nose
        this.cable(nose, tie)
        tie = [o.x - 0.731 * sn * k, o.y + 1.422 * k, o.z - 0.731 * cs * k]
      } else this.cable(nose, [o.x + 1.337, this.floor + 0.406, o.z - 2.74])
      this.traffic.push({ x: o.x, z: o.z, yaw: o.a, speed: standing ? 0 : 1.029, camel: true })
    }
    this.time.needsUpdate = true
    this.mesh.instanceMatrix.needsUpdate = true
    this.guide.instanceMatrix.needsUpdate = true
  }
  // The moving end of the first lead follows the fingers of the guide.
  tie(hand: T.Vector3) {
    if (!this.front || !this.guide.visible) return
    const n = this.guide.count
    this.guide.count = 0
    this.cable(this.front, [hand.x, hand.y, hand.z])
    this.guide.count = n
    this.guide.instanceMatrix.needsUpdate = true
  }
  dispose() {
    this.mesh.dispose()
    this.shape.dispose()
    this.mesh.material.dispose()
    this.depth.dispose()
    this.guide.dispose()
    this.guide.geometry.dispose()
    this.guide.material.dispose()
  }
}
