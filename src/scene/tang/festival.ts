import * as T from 'three'
import { Fixtures, shift, type Location } from './fixtures'
import { Joinery, Surface as S, type XYZ } from './joinery'
import type { Pen } from '../pen'
import { randomSource } from '../geometry'

const red = '#8f301f',
  shadow = '#54271b',
  gold = '#c6974c',
  dark = '#563521',
  teal = '#305154'
const pi = Math.PI,
  turn = pi * 2
const round = (a: number, r: number, y: number): XYZ => [Math.sin(a) * r, y, Math.cos(a) * r]
const rings = 12
export type Spectator = Location & { step: number; linked: boolean }
export const lightTree = new WeakMap<Pen, T.Vector3>()
export const gathering = new WeakMap<Pen, Spectator[]>()

const tones = ['#bd4328', '#9a2a1d', '#945c38', '#25504e']
const lampGold = '#e7bd77'
type Sparks = { at: Location; size: number }[]

// Bowl on a foot with a lifted lip. Kept small enough for the close rows
// on the outer rails, enlarged at the five-branched lamps below.
function saucer(b: Joinery) {
  b.lathe(
    0,
    0,
    0,
    [
      [0, 0.071],
      [0.049, 0.058],
      [0.068, 0.081],
      [0.109, 0.129],
      [0.121, 0.127],
      [0.114, 0.108],
      [0.08, 0.062],
      [0.078, 0],
    ],
    '#94613b',
    S.Brass,
    8,
  )
}
function bloom(b: Joinery) {
  b.lathe(
    0,
    0.04,
    0,
    [
      [0, 0.038],
      [0.12, 0.14],
      [0.218, 0.149],
      [0.252, 0.131],
      [0.268, 0.04],
    ],
    lampGold,
    S.Lantern,
    11,
  )
  for (let j = 0; j < 7; j++) {
    const a = (j * turn) / 7
    b.grid(
      4,
      5,
      (u, v) =>
        round(
          a + (u - 0.5) * 0.954 * Math.sin(v * pi) ** 0.56,
          0.075 + 0.128 * v + 0.031 * Math.sin(v * pi),
          0.032 + 0.217 * v + 0.023 * Math.sin(u * pi),
        ),
      '#d86428',
      S.Linen,
    )
  }
}
// The bracket extends all the way from the axial timbers to a turned rim.
// Silk falls between adjacent arms. The colours, levels and proportions are
// interpretive. The 713 description does not give a construction drawing.
function rack(b: Joinery) {
  const beam = (a: XYZ, q: XYZ, w: number, c: string) => b.beam(a, q, w, c, S.Wood)
  for (let j = 0; j < rings; j++) {
    const a = (j * turn) / rings
    const arc = (u: number) => ((j + u) * turn) / rings
    const q = (u: number, h: number, r = 1): XYZ => round(arc(u), r, h)
    beam(q(0, -2.54, 0.32), q(0, -0.088, 0.959), 0.103, red)
    beam(q(0, -0.187, 0.251), q(0, -0.187), 0.119, shadow)
    beam(q(0, -0.092, 0.389), q(0, -0.092, 1.022), 0.078, gold)
    for (const y of [-0.337, -0.149, -0.037]) {
      b.grid(
        13,
        5,
        (u, v) => q(u, y + Math.sin(v * turn) * 0.059, 1 + 0.007 * Math.cos(v * turn)),
        y < -0.2 ? shadow : gold,
        y < -0.2 ? S.Wood : S.Brass,
      )
    }
    b.grid(14, 1, (u, v) => q(u, -0.172 - v * 0.144, 0.999), red, S.Brocade)
    for (let i = 0; i < 6; i++) {
      const h = i / 6
      b.grid(
        6,
        4,
        (u, v) => q(h + 0.044 * u, 0.432 * v - 0.068, 0.889 + 0.004 * Math.cos(u * pi)),
        '#793324',
        S.Wood,
      )
    }
    b.grid(12, 3, (u, v) => q(u, 0.438 - 0.161 * v, 0.889), '#98592c', S.Wood)
    // Scalloped swags run below the rows of lights. Threaded gold edges
    // follow the same arc as the pleated silk between each pair of posts.
    const swag = (u: number, v: number): XYZ => {
      const s = Math.sin(pi * u)
      const fall = 0.357 + (0.734 + 0.493 * v) * s + 0.126 * v
      return q(u, -fall, 1 + 0.037 * s + 0.024 * s * Math.sin(25 * u + v))
    }
    b.grid(24, 6, swag, j % 3 ? tones[j % 2] : teal, S.Brocade)
    b.grid(
      24,
      1,
      (u, v) => {
        const [x, y, z] = swag(u, 0.936 + 0.063 * v)
        return [x * 1.005, y - 0.013, z * 1.005]
      },
      gold,
      S.Bamboo,
    )
    const start = round(a, 0.972, -0.22)
    const crown = round(a, 1.235, 1.066)
    const crook: XYZ = round(a, 1.169, 0.36)
    beam(start, crook, 0.047, red)
    beam(crook, crown, 0.035, gold)
    b.grid(
      10,
      5,
      (u, v) => q(u, -0.099 + 0.066 * Math.cos(v * turn), 0.709 + 0.014 * Math.sin(v * turn)),
      red,
      S.Wood,
    )
  }
}

function pole(b: Joinery) {
  b.lathe(
    0,
    -0.231,
    0,
    [
      [0, 8.413],
      [0.48, 8.41],
      [0.49, 8.17],
      [0.57, 8.156],
      [0.61, 7.924],
      [1.664, 7.764],
      [1.691, 7.955],
      [1.939, 7.998],
      [2.038, 7.099],
    ],
    shadow,
    S.Wood,
    48,
  )
  b.lathe(
    0,
    1.523,
    0,
    [
      [0, 7.808],
      [0.249, 7.907],
      [0.437, 7.13],
      [0.45, 0.372],
    ],
    gold,
    S.Brass,
    36,
  )
  b.post(0, 29.9, 0, 0.994, 58.34, dark)
  for (let j = 0; j < rings; j++) {
    const a = (turn * j) / rings,
      step = turn / rings
    const line = (k: number, h: number) => round(a + k * step, 4.889 - h * 0.033, h)
    b.beam(line(0, 1.51), line(0, 50.17), 0.331, red, S.Wood, true)
    b.beam(line(0, 48.11), round(a, 0.427, 55.831), 0.212, gold)
    for (let i = 0; i < 10; i++) {
      const h = 2.161 + i * 4.911
      b.beam(line(0, h), line(1, h), 0.26, shadow)
      b.beam(line(0, h), line(1, h + 4.911), 0.148, red)
      b.beam(line(1, h), line(0, h + 4.911), 0.148, red)
      b.grid(
        8,
        10,
        (u, v) => {
          const [x, y, z] = line(0.031 + 0.94 * u, h + 0.111 + 4.682 * v)
          const k = 0.941 + 0.017 * Math.sin(15 * u + 0.531 * Math.sin(3 * v))
          return [x * k, y, z * k]
        },
        (j + i) % 5 === 0 ? teal : red,
        S.Brocade,
      )
    }
    // Separate tapered ribbons hang from the crown.
    for (const s of [-1, 1])
      b.grid(
        6,
        26,
        (u, v) => {
          const angle = a + (u - 0.5) * 0.061 + s * (0.03 + 0.145 * v)
          const length = v * (9.26 + 1.31 * Math.sin(a) + 0.221 * Math.sin(14 * u))
          return round(
            angle,
            1.35 + 6.47 * v + 0.351 * Math.sin(v * pi * 4 + j) + 0.132 * Math.sin(u * 9),
            56.3 - length,
          )
        },
        s > 0 ? gold : tones[j % 4],
        S.Linen,
      )
    b.grid(
      10,
      9,
      (u, v) =>
        round(
          a + (u - 0.5) * 0.644 * Math.sin(v * pi) ** 0.62,
          1.18 + 1.375 * v + 0.418 * Math.sin(v * pi),
          54.412 + v * 3.715 + 0.419 * Math.sin(u * pi),
        ),
      j % 2 ? gold : red,
      S.Brass,
    )
    b.beam(round(a, 6.421, 1.94), round(a, 4.52, 7.038), 0.282, red, S.Wood, true)
  }
  b.lathe(
    0,
    53.86,
    0,
    [
      [0, 1.754],
      [0.425, 1.884],
      [0.95, 1.169],
      [1.237, 1.261],
      [1.528, 0.397],
      [3.991, 0.359],
      [4.112, 0.608],
      [4.3, 0.713],
      [4.6, 0.368],
      [5.653, 0.042],
    ],
    gold,
    S.Brass,
    25,
  )
  b.ball(0, 57.37, 0, 2.74, 3.97, 2.74, '#eea05a', S.Lantern)
}
// Small pools of oil have much hotter centres than the surrounding haze.
// Their radius is measured in world units and projected in each view.
// Additive light uses scene depth, so a passing sleeve can hide a flame.
function kindle(p: Pen, spots: Sparks, label: string) {
  if (!p.textures || !spots.length) return
  const xyz: number[] = [],
    misc: number[] = []
  const random = randomSource(spots.length * 719)
  for (const { at, size } of spots) {
    xyz.push(at.x, at.y, at.z)
    misc.push(size, random() * turn, 0.21 + random() * 0.23)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
  g.setAttribute('ember', new T.Float32BufferAttribute(misc, 3))
  g.computeBoundingSphere()
  const height = { value: 720 }
  const mat = new T.ShaderMaterial({
    uniforms: { night: p.uniforms.night, seconds: p.uniforms.seconds, height },
    vertexShader: `
     uniform float seconds,night,height;
     attribute vec3 ember;
     varying float warmth,fire,phase;
     void main(){
       float t=seconds+ember.y;
       float s=.909+.091*sin(7.*t+ember.y)+.064*sin(12.*t+.54*sin(9.*t));
       vec4 q=modelViewMatrix*vec4(position,1.);
       gl_Position=projectionMatrix*q;
       phase=sin(12.*t+ember.y);
       warmth=ember.z;
       float size=height*projectionMatrix[1][1]*ember.x/max(1.,-q.z);
       gl_PointSize=clamp(size,1.,166.);
       fire=s*night*clamp(.192*size,0.,1.)*(1.-smoothstep(473.,1507.,-q.z));
     }`,
    fragmentShader: `
     varying float warmth,fire,phase;
     void main(){
       vec2 p=gl_PointCoord-.5;
       p.x+=.046*phase*min(p.y,.0);
       float glow=exp(-dot(p,p)*56.);
       float hot=exp(-dot(p*p,vec2(1020.,431.)));
       float white=exp(-dot(p*p,vec2(1990.,1642.)));
       gl_FragColor=vec4((vec3(1.,warmth,.038)*(glow*.211+hot*2.66)+white*vec3(1.62,1.09,.39))*fire,1.);
     }`,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    toneMapped: false,
  })
  const mesh = new T.Points(g, mat)
  mesh.name = label
  mesh.renderOrder = 71
  mesh.onBeforeRender = (r) => {
    height.value = r.domElement.height
  }
  p.infillGroup.add(mesh)
  p.extensions.push({
    update: (c) => {
      mesh.visible = c.position.distanceToSquared(g.boundingSphere!.center) < 1660 ** 2
    },
    dispose: () => {
      mat.dispose()
      g.dispose()
    },
  })
}

function branch(b: Joinery) {
  b.lathe(
    0,
    0,
    0,
    [
      [0, 0.488],
      [0.118, 0.486],
      [0.17, 0.401],
      [0.219, 0.42],
      [0.312, 0.226],
      [0.348, 0.261],
      [0.412, 0.14],
      [0.56, 0.124],
      [0.59, 0.192],
      [0.65, 0.182],
      [0.681, 0.107],
      [1.65, 0.083],
      [1.774, 0.129],
      [1.88, 0.093],
      [2.29, 0.089],
      [2.411, 0.21],
      [2.45, 0.204],
    ],
    '#80532e',
    S.Brass,
    22,
  )
  for (let j = 0; j < 10; j++) {
    const a = (j * turn) / 10
    b.grid(
      8,
      7,
      (u, v) =>
        round(
          a + (u - 0.5) * 0.663 * Math.sin(v * pi) ** 0.69,
          0.141 + 0.317 * v,
          0.613 - 0.374 * v + 0.05 * Math.sin(pi * u),
        ),
      gold,
      S.Brass,
    )
  }
  for (const yaw of [0, pi / 2]) b.box(0, 1.715, 0, 0.086, 0.124, 1.897, dark, S.Wood, yaw)
  for (let i = 0; i < 4; i++) {
    const a = (i * pi) / 2
    b.beam(round(a, 0.037, 1.277), round(a, 0.753, 1.727), 0.067, red, S.Wood, true)
    b.beam(round(a, 0.88, 1.673), round(a, 0.88, 2.088), 0.129, gold, S.Brass, true)
    const [x, y, z] = round(a, 0.88, 2.017)
    b.lathe(
      x,
      y,
      z,
      [
        [0, 0.111],
        [0.067, 0.231],
        [0.092, 0.21],
        [0.114, 0.102],
      ],
      gold,
      S.Brass,
      16,
    )
  }
}
function lampStand(d: Fixtures, q: Location, fire: Sparks, k = 1, solid = true) {
  d.stamp('莲座多枝灯', q, branch, 120, k)
  for (let i = 0; i < 5; i++) {
    const [x, y, z] = round((i * pi) / 2, i === 4 ? 0 : 0.88, i === 4 ? 2.438 : 2.129)
    const base = shift(q, x * k, y * k, z * k)
    d.stamp('莲盏', base, bloom, 94, k)
    fire.push({ at: shift(base, 0, 0.278 * k, 0), size: 1.63 * k })
    d.light(shift(base, 0, 0.184 * k, 0), k * 0.198)
  }
  if (solid) d.block(q, 0.941 * k, 0.941 * k, 2.971 * k)
}

// Low fired-clay lamps set on the projecting corners of stall tables.
// The oil, wick and feet stay in the same place for day and night.
export function stallLights(d: Fixtures, counters: Location[]) {
  const fire: Sparks = []
  for (const q of counters) {
    d.stamp(
      '陶灯',
      q,
      (b) => {
        b.lathe(
          0,
          0,
          0,
          [
            [0, 0.1],
            [0.026, 0.108],
            [0.041, 0.068],
            [0.062, 0.052],
            [0.258, 0.028],
            [0.297, 0.057],
            [0.341, 0.101],
            [0.36, 0.146],
            [0.389, 0.157],
            [0.396, 0.151],
            [0.367, 0.138],
            [0.357, 0.116],
            [0.355, 0],
          ],
          '#835032',
          S.Ceramic,
          18,
        )
        b.lathe(
          0,
          0.359,
          0,
          [
            [0, 0.118],
            [0.009, 0.127],
            [0.01, 0],
          ],
          '#54301b',
          S.Brass,
          16,
        )
        b.beam([0, 0.36, 0], [0.115, 0.411, 0], 0.019, '#3f2618', S.Linen)
      },
      67,
    )
    const at = shift(q, 0.111, 0.458, 0)
    d.light(at, 0.442)
    fire.push({ at, size: 1.431 })
  }
  kindle(d.pen, fire, '市肆灯花')
}

// The gate faces west. Leave the approach, three portal axes and horse
// route clear. Distances are local to the gate, including community edits.
export function vigil(p: Pen) {
  const site = p.city.sites.find((s) => s.id === 'anfu' && s.kind === 'gate')
  if (!site) return
  const gate = { x: site.at[0], y: 0, z: site.at[1], a: ((site.angle ?? -90) * pi) / 180 }
  const o = shift(gate, -28, 0, 94)
  o.y = p.ground.elevation(o.x, o.z)
  const d = new Fixtures(p, site.id),
    sparks: Sparks = []
  lightTree.set(p, new T.Vector3(o.x, o.y + 7.96, o.z))
  const base = d.coat.onBeforeCompile
  d.coat.customProgramCacheKey = () => 'tang-lamplit-scaffold'
  d.coat.onBeforeCompile = (shader, renderer) => {
    base.call(d.coat, shader, renderer)
    shader.uniforms.basePoint = { value: new T.Vector3(o.x, o.y, o.z) }
    shader.fragmentShader =
      'uniform vec3 basePoint;\n' +
      shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `
     #include <emissivemap_fragment>
     // Local bounce from each tier of flames. The four ground irradiance
     // slices stop short of the upper balconies.
     vec3 lampLocal=place-basePoint;
     float shelf=clamp(floor((lampLocal.y-8.13)/4.916+.57),.0,8.);
     float dr=length(lampLocal.xz)-(12.32-.73*shelf);
     float dh=lampLocal.y-8.33-4.916*shelf;
     float fall=1./(1.+.484*dr*dr+.92*dh*dh);
     float sway=.954+.044*sin(4.77*passing+place.x*1.31-2.1*place.z);
     totalEmissiveRadiance+=afterDark*vec3(1.,.333,.074)*fall*sway*(sqrt(max(vec3(.0),diffuseColor.rgb))*.773+vec3(.037));
    `,
      )
  }
  d.stamp('灯轮立架', o, pole, 1670)
  d.block(o, 16.71, 16.71, 59.6)
  // The lower canopy extends beyond the timber base.
  p.skyline.raise(o.x - 15.7, o.z - 15.7, o.x + 15.7, o.z + 15.7, o.y + 53.77)
  for (let j = 0; j < 9; j++) {
    const y = 8.13 + 4.916 * j,
      r = 12.32 - 0.73 * j
    const at = shift(o, 0, y, 0, (j * pi) / rings)
    d.stamp('锦绮灯树', at, rack, 1557, r, 1, r)
    for (let i = 0; i < rings; i++) {
      const a = (i * turn) / rings
      const light = shift(at, ...round(a, r * 1.235, 1.062))
      d.stamp('莲盏', light, bloom, 533, 2.846)
      sparks.push({ at: shift(light, 0, 0.748, 0), size: 3.61 })
      if (j < 2) d.light(shift(light, 0, 0.4, 0), 1)
      for (let k = 0; k < 14; k++) {
        const pos = shift(at, ...round(a + (turn * (k + 0.5)) / (14 * rings), r, 0.016))
        d.stamp('油盏', pos, saucer, 237)
        sparks.push({ at: shift(pos, 0, 0.162, 0), size: 1.128 })
        const next = shift(at, ...round(a + (turn * k) / (14 * rings), r * 0.889, 0.439))
        d.stamp('油盏', next, saucer, 237, 0.79)
        sparks.push({ at: shift(next, 0, 0.131, 0), size: 0.931 })
      }
      if (j < 2) d.light(shift(at, ...round(a, r, 0.128)), 1)
    }
  }
  for (let i = 0; i < rings; i++) {
    const a = (i * turn) / rings
    const lamp = shift(o, ...round(a, 10.694, 0), a)
    lamp.y = p.ground.elevation(lamp.x, lamp.z)
    lampStand(d, lamp, sparks, 1.31)
  }
  for (const s of [-1, 1]) {
    for (let j = 0; j < 6; j++) {
      const lamp = shift(gate, 16 * s, 0, 123 + 11.7 * j)
      lamp.y = p.ground.elevation(lamp.x, lamp.z)
      lampStand(d, lamp, sparks, 0.982)
    }
  }
  for (const s of [-1, 1]) {
    for (const n of [5.896, 18.4]) {
      const at = shift(gate, n * s, 0, 12.241)
      at.y = p.ground.elevation(at.x, at.z)
      lampStand(d, at, sparks, 1.139)
    }
  }
  // Curved files share a rhythm; the spaces between them admit other
  // visitors. Keep residents away from the main riding lane and plinth.
  const people: Spectator[] = []
  const rand = randomSource(7130115)
  const seated: Location[] = []
  for (let i = 0; i < rings; i++) {
    if (i === 3 || i === 4) continue
    const a = (i * turn) / rings + pi / rings
    const lamp = shift(o, ...round(a, 19.7, 0), a)
    lamp.y = p.ground.elevation(lamp.x, lamp.z)
    lampStand(d, lamp, sparks, 0.902)
    seated.push(lamp)
  }
  for (let j = 0; j < 70; j++) {
    if (j % 14 > 10) continue
    const step = (j * turn) / 70
    const at = shift(o, ...round(step, 14.176, 0), step)
    at.y = p.ground.elevation(at.x, at.z)
    people.push({ ...at, linked: true, step })
  }
  const room = (x: number, z: number, p: Location) => (x - p.x) ** 2 + (z - p.z) ** 2
  for (let j = 0; j < 530; j++) {
    const theta = rand() * turn,
      r = 17.09 + 19 * rand() ** 1.84
    const at = shift(o, ...round(theta, r, 0), theta + pi + (rand() - 0.5) * 0.76)
    const { x, z } = at
    if (Math.abs(z - gate.z) < 12 || Math.abs(x - gate.x + 50) < 10 || z < gate.z - 65) continue
    if (people.some((q) => room(x, z, q) < 1.379) || seated.some((q) => room(x, z, q) < 2.39))
      continue
    if (p.ground.height(x, z) === null) continue
    at.y = p.ground.elevation(x, z)
    people.push({ ...at, linked: false, step: theta })
    if (people.length >= 268) break
  }
  gathering.set(p, people)
  d.finish()
  kindle(p, sparks, '上元灯火')
}
