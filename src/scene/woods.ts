import * as T from 'three'
import type { Uniforms } from './surfaces'
import { randomSource } from './geometry'

type Leaf = 'leaves' | 'needles' | 'trails' | 'grass'
const patterns = new Map<Leaf, T.CanvasTexture>()
// The mask is generated once. All instances share the same cutout for lighting and shadows.
function sprig(kind: Leaf) {
  if (typeof document === 'undefined') return null
  const prior = patterns.get(kind)
  if (prior) return prior
  const c = document.createElement('canvas')
  c.width = c.height = 512
  const g = c.getContext('2d')!
  const rand = randomSource(51723)
  const stem = (x: number, y: number, w: number, h: number, b: number, v: number) => {
    g.strokeStyle = `rgb(${v} ${v} ${v})`
    g.lineWidth = b
    g.beginPath()
    g.moveTo(x, y)
    g.lineTo(w, h)
    g.stroke()
  }
  const leaf = (x: number, y: number, a: number, l: number, w: number, v: number) => {
    g.fillStyle = `rgb(${v} ${v} ${v})`
    g.beginPath()
    g.ellipse(x, y, l, w, a, 0, 6.284)
    g.fill()
  }
  if (kind === 'grass') {
    for (let i = 0; i < 124; i++) {
      const x = rand() * 468 + 20,
        h = 54 + rand() * (242 - 170 * Math.abs(x / 256 - 1))
      const dx = (rand() - 0.5) * 216,
        v = 112 + rand() * 139
      g.fillStyle = `rgb(${v} ${v} ${v})`
      g.beginPath()
      g.moveTo(x, 512)
      g.quadraticCurveTo(x + dx * 0.3, 512 - h * 0.94, x + dx, 512 - h)
      g.quadraticCurveTo(x + dx * 0.33 + 9, 512 - h * 0.89, x + 11, 512)
      g.fill()
    }
  } else if (kind === 'trails') {
    for (let i = 0; i < 29; i++) {
      const x = 40 + rand() * 432,
        h = 198 + rand() * 308,
        phase = rand() * 6.28
      let a = x
      for (let y = 0; y < h; y += 7) {
        const b = x + 13 * Math.sin(phase + y * 0.017) + y * 0.042
        stem(a, y, b, y + 7, 2, 101)
        leaf(
          b + (rand() - 0.5) * 13,
          y,
          (rand() - 0.5) * 1.55 + 1.56,
          8 + rand() * 15,
          1.68 + rand() * 2,
          124 + rand() * 129,
        )
        a = b
      }
    }
  } else {
    const pine = kind === 'needles'
    function fork(x: number, y: number, angle: number, len: number, depth: number) {
      const X = x + Math.sin(angle) * len,
        Y = y - Math.cos(angle) * len
      stem(x, y, X, Y, 0.95 + depth * 0.88, 96)
      if (depth > 0) {
        for (let k = -1; k <= 1; k++)
          fork(
            X,
            Y,
            angle * 0.63 + k * (0.44 + rand() * 0.71) + (rand() - 0.5) * 0.45,
            len * (0.59 + rand() * 0.22),
            depth - 1,
          )
      }
      if (depth < 2) {
        for (let k = 0; k < (pine ? 34 : 21); k++) {
          const t = rand(),
            b = angle + (k % 2 ? 1 : -1) * (0.3 + rand() * 0.97)
          const r = rand() * 29
          leaf(
            x + (X - x) * t + r * Math.sin(b),
            y + (Y - y) * t - r * Math.cos(b),
            b - 1.57 + (rand() - 0.5) * 0.77,
            pine ? rand() * 17 + 12 : rand() * 9 + 5,
            pine ? 1.95 : rand() * 5 + 2.6,
            127 + rand() * 127,
          )
        }
      }
    }
    fork(254, 502, -0.034, 142, 5)
  }
  const t = new T.CanvasTexture(c)
  t.colorSpace = T.NoColorSpace
  t.anisotropy = 2
  t.name = kind
  patterns.set(kind, t)
  return t
}

export function foliageMaterial(kind: Leaf, u: Uniforms) {
  const mat = new T.MeshLambertMaterial({
    map: sprig(kind),
    side: T.DoubleSide,
    alphaTest: 0.32,
    alphaToCoverage: true,
  })
  mat.name = kind
  mat.customProgramCacheKey = () => kind
  mat.onBeforeCompile = (s) => {
    s.uniforms.elapsed = u.seconds
    s.uniforms.lightDir = u.sun
    s.uniforms.night = u.night
    s.vertexShader =
      'uniform float elapsed; varying float skyLight,backlit; uniform vec3 lightDir;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `
    #include <begin_vertex>
    vec3 P=(instanceMatrix*vec4(position,1.)).xyz;
    float phase=dot(P.xz,vec2(.86,.33))+P.y*.4;
    float bend=(sin(elapsed*1.74+phase)+.44*sin(elapsed*2.52+phase*2.8));
    transformed.x+=bend*${kind === 'grass' ? '.1' : kind === 'trails' ? '.049' : '.013'}*${kind === 'trails' ? '(1.-uv.y)' : 'uv.y'};
    // Small, direction-dependent variations keep the leaf sprays from lining up
    // into a repeated horizontal canopy. The trunk stays rooted.
    float seed=dot(instanceMatrix[3].xz,vec2(1.513,2.267));
    float irregular=sin(seed+position.x*9.+position.z*6.)+sin(position.y*13.+seed);
    transformed.y+=.041*irregular*${kind === 'grass' ? 'uv.y' : '1.'};
    skyLight=clamp(.714+position.y*1.26+.15*sin(phase*.67)+.103*irregular,.17,1.26);
    backlit=pow(max(.0,dot(lightDir,normalize(P-cameraPosition))),3.);
   `,
      )
    s.fragmentShader =
      'varying float skyLight,backlit; uniform float night;\n' +
      s.fragmentShader
        .replace(
          '#include <opaque_fragment>',
          `
     outgoingLight*=skyLight*.73;
     outgoingLight+=diffuseColor.rgb*skyLight*(.145+.91*backlit)*vec3(1.087,.996,.547)*(1.-night*.88);
     #include <opaque_fragment>`,
        )
        .replace(
          '#include <fog_fragment>',
          `
     #ifdef USE_FOG
       float zeta=max(vFogDepth-6.,0.)*fogDensity;
       float haze=1.-exp(-zeta*zeta*(.26+.66*smoothstep(.3,1.46,zeta)));
       vec3 tint=mix(fogColor*vec3(.49,.58,.71),fogColor,smoothstep(.51,1.74,zeta));
       gl_FragColor.rgb=mix(gl_FragColor.rgb,tint,haze);
     #endif
     `,
        )
  }
  return mat
}

// A crown is one instanced mesh. Radial sprays are pitched in layers, including the top
// surface visible to a circling bird. Normals point out of the crown, not along each card.
export function sprays(kind: Leaf, remote = false) {
  const xyz: number[] = [],
    normals: number[] = [],
    uv: number[] = [],
    ix: number[] = []
  const random = randomSource(98023)
  const pine = kind === 'needles',
    willow = kind === 'trails',
    grass = kind === 'grass'
  const count = remote ? 13 : grass ? 4 : willow ? 21 : pine ? 35 : 33
  for (let i = 0; i < count; i++) {
    const t = (i + 0.5) / count,
      a = i * 2.39996 + 0.71 * random(),
      sn = Math.sin(a),
      cs = Math.cos(a)
    const base = grass
      ? -0.5
      : willow
        ? 0.26 + random() * 0.21
        : pine
          ? -0.46 + t * 0.76 + (random() - 0.5) * 0.108
          : -0.371 + t * 0.491 + (random() - 0.5) * 0.167
    const rise = grass
      ? 1
      : willow
        ? -0.475 - random() * 0.51
        : pine
          ? 0.119 + random() * 0.144
          : 0.207 + t * 0.12 + random() * 0.179
    const reach = grass
      ? 0.19
      : willow
        ? 0.066 + random() * 0.076
        : pine
          ? (0.45 + 0.206 * random()) * (1 - t * 0.91)
          : (0.262 + 0.283 * random()) * (1 - Math.pow(t, 2.6))
    const w = grass
      ? 1
      : willow
        ? 0.228 + random() * 0.146
        : pine
          ? (0.69 + 0.23 * random()) * (1 - 0.82 * t)
          : (0.413 + random() * 0.24) * (1.04 - 0.32 * t)
    const offset = willow
      ? 0.189 + random() * 0.219
      : grass
        ? 0.04
        : pine
          ? 0
          : 0.034 + random() * 0.078
    const tilt = (random() - 0.5) * (willow ? 0.23 : pine ? 0.116 : 0.41),
      drift = (random() - 0.5) * 0.154
    const start = xyz.length / 3
    const cols = grass || willow || remote ? 1 : 2
    const rows = grass || remote ? 1 : 2
    for (let k = 0; k <= rows; k++) {
      const q = k / rows
      for (let j = 0; j <= cols; j++) {
        const u = j / cols
        const r =
          offset +
          reach * q +
          Math.sin(u * Math.PI) * 0.04 +
          (willow ? 0.085 * Math.sin(q * Math.PI) : 0)
        const s = (u - 0.5) * w * (remote ? 1.34 : 1) + drift * q
        const x = sn * r + cs * s,
          z = cs * r - sn * s
        const h =
          base +
          rise * q +
          tilt * (u - 0.5) +
          (grass || willow ? 0 : Math.sin(q * Math.PI) * (pine ? 0.089 : 0.103))
        xyz.push(x, h, z)
        uv.push(u, willow ? 1 - q : q)
        const n = new T.Vector3(x, grass ? 0.87 : h + 0.163, z).normalize()
        normals.push(n.x, n.y, n.z)
        const b = start + k * (cols + 1) + j
        if (k * j) ix.push(b - cols - 2, b - cols - 1, b, b - cols - 2, b, b - 1)
      }
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
  geo.setAttribute('normal', new T.Float32BufferAttribute(normals, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setIndex(ix)
  return geo
}
