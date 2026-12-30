import * as T from 'three'
import { Joinery, Surface as S, type XYZ } from './joinery'
import type { Pen } from '../pen'
import { Fixtures, shift, type Location } from './fixtures'

const pole = '#674628',
  gold = '#c0904a',
  straw = '#ae8852',
  ink = '#3a241a',
  thread = '#e3c694'
const tau = Math.PI * 2
export const tones = [
  '#ae5432',
  '#224c56',
  '#9e3523',
  '#c39451',
  '#617353',
  '#79362c',
  '#bd8458',
  '#43516a',
  '#917145',
  '#745640',
]
const signs = ['果', '絹', '酒', '胡餅', '藥', '茶', '錦', '瓷', '香', '酒', '胡餅', '布']

// Section through an oiled-cloth shelter, tensioned at both corners. The
// drop at the leading edge hangs free of the roof and the merchant's goods.
export function awning(b: Joinery, k: number) {
  const dye = tones[k],
    span = k % 3 === 1 ? 3.07 : 2.42
  const high = 3.34 + (k % 2) * 0.17
  const top = (u: number, v: number): XYZ => {
    const bend = Math.sin(u * Math.PI)
    const f =
      Math.sin(u * 39.5 + 0.7 * Math.sin(5 * v + u * 8)) * 0.014 +
      Math.sin(u * 18.2 - 0.3 * v) * 0.027
    return [
      (u - 0.5) * span * 2,
      high - (high - 2.571) * v - 0.192 * Math.sin(v * Math.PI) - bend * (0.074 + 0.133 * v) + f,
      0.133 + 3.69 * v,
    ]
  }
  b.grid(36, 11, top, dye, S.Linen, (u, v) => 0.6 + 0.36 * v + 0.097 * Math.sin(38 * u))
  for (const side of [0, 1]) {
    const x = (side - 0.5) * (2 * span - 0.18)
    b.post(x, 1.421, 3.651, 0.083, 2.723, pole)
    b.post(x, 2.701, 3.651, 0.125, 0.173, ink)
    b.beam([x, high - 0.08, 0.11], [x, 2.48, 3.69], 0.073, '#84603c', S.Wood, true)
    for (const j of [0, 1, 2]) b.post(x, 2.146 + j * 0.037, 3.651, 0.104, 0.032, straw, S.Bamboo)
    b.beam([x, 1.86, 3.64], [x, 2.552, 2.925], 0.066, pole)
    b.beam([x, 1.923, 3.617], [x - Math.sign(x) * 0.552, 2.482, 3.617], 0.062, pole)
    b.beam([x, 2.577, 3.67], [x * 0.59, high + 0.02, 0.14], 0.018, straw, S.Bamboo, true)
  }
  b.beam([-span - 0.14, 2.45, 3.64], [span + 0.14, 2.45, 3.64], 0.078, pole, S.Wood, true)
  const hem = (u: number, v: number): XYZ => {
    const [x, y, z] = top(u, 1)
    const fringe =
      0.243 + 0.034 * Math.sin(u * 18.2) + 0.079 * Math.sqrt(Math.abs(Math.sin(Math.PI * u * 8)))
    return [x, y - v * fringe, z + v * 0.041 * Math.sin(u * 46.7)]
  }
  b.grid(64, 4, hem, dye, S.Linen)
  for (const v of [0.11, 0.812])
    b.grid(
      64,
      1,
      (t, s) => {
        const [x, y, z] = hem(t, v + s * 0.056)
        return [x, y, z + 0.009]
      },
      k % 3 ? thread : gold,
      S.Linen,
    )
  for (let j = 0; j < 9; j++) {
    const [x, y, z] = hem(j / 8, 1)
    b.beam([x, y, z], [x + 0.008, y - 0.111, z + 0.01], 0.017, straw, S.Linen)
    b.lathe(
      x + 0.008,
      y - 0.111,
      z + 0.01,
      [
        [-0.061, 0.022],
        [0, 0.012],
        [0.029, 0.017],
        [0.051, 0.003],
      ],
      gold,
      S.Linen,
      6,
    )
  }
  for (const edge of [0, 0.988])
    b.grid(
      1,
      9,
      (u, v) => {
        const [x, y, z] = top(edge + 0.012 * u, v)
        return [x, y + 0.008, z]
      },
      k % 2 ? ink : gold,
      S.Linen,
    )
  if (k % 2 === 0)
    for (let j = 0; j < 3; j++)
      b.grid(
        2,
        9,
        (u, v) => {
          const [x, y, z] = top((j + 1) * 0.25 + 0.007 * u, v)
          return [x, y + 0.006, z]
        },
        k === 4 ? '#a39164' : '#cf9e64',
        S.Linen,
      )
}
export function hanging(b: Joinery, k: number) {
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * 0.781
    const len = 1.32 + ((i * 0.724) % 1) * 0.91
    const pt = (u: number, v: number): XYZ => [
      x + (u - 0.5) * 0.843,
      3.27 - v * len + 0.054 * v * Math.sin(13 * u + i),
      0.09 * Math.sin(u * 9 + 0.5 * v) + 0.171 * Math.sin(5.04 * v + i) + v * 0.243,
    ]
    b.grid(10, 11, pt, tones[(k + i) % tones.length], i % 2 ? S.Brocade : S.Linen)
    for (const h of [0.08, 0.871, 0.906])
      b.grid(
        10,
        1,
        (u, v) => {
          const [X, Y, Z] = pt(u, h + v * 0.019)
          return [X, Y, Z + 0.016]
        },
        gold,
        S.Brocade,
      )
  }
  b.beam([-1.86, 3.286, 0], [1.861, 3.286, 0], 0.048, pole, S.Wood, true)
}
export function lantern(b: Joinery, k: number) {
  const weathered = k % 2 ? '#ce5928' : '#e1bd79'
  const n = k === 2 ? 6 : k === 1 ? 8 : 12
  const section: [number, number][] =
    k === 2
      ? [
          [-0.32, 0.117],
          [-0.246, 0.235],
          [0.261, 0.235],
          [0.32, 0.132],
        ]
      : [
          [-0.331, 0.154],
          [-0.272, 0.217],
          [-0.19, 0.244],
          [0.19, 0.244],
          [0.272, 0.217],
          [0.331, 0.154],
        ]
  b.lathe(0, 0, 0, section, weathered, S.Lantern, n)
  for (const side of [-1, 1]) {
    b.post(0, side * 0.334, 0, 0.357, 0.067, ink)
    b.post(0, side * 0.378, 0, 0.23, 0.033, gold, S.Brass)
  }
  for (let j = 0; j < n; j++) {
    const t = (j * tau) / n
    const pt = ([h, r]: [number, number]): XYZ => [
      Math.cos(t) * (r + 0.002),
      h,
      Math.sin(t) * (r + 0.002),
    ]
    for (let i = 1; i < section.length; i++) b.beam(pt(section[i - 1]), pt(section[i]), 0.012, pole)
  }
  b.post(0, 0.481, 0, 0.017, 0.217, straw, S.Bamboo)
  b.post(0, -0.481, 0, 0.018, 0.217, straw, S.Bamboo)
  b.lathe(
    0,
    -0.487,
    0,
    [
      [-0.236, 0.083],
      [-0.076, 0.031],
      [-0.037, 0.051],
      [0.012, 0.031],
      [0.05, 0.006],
    ],
    k ? '#a13222' : '#b57327',
    S.Linen,
    9,
  )
}
export function fringe(b: Joinery, k: number) {
  const hue = k % 2 ? '#923125' : '#ddad47'
  for (let j = 0; j < 4; j++) {
    const x = (j - 1.5) * 0.25
    b.beam([x, 0.31, 0], [x, -0.28, 0], 0.014, straw, S.Bamboo)
    for (let q = 0; q < 7; q++) {
      const y = 0.24 - q * 0.09,
        a = q * 2.417
      b.lathe(
        x + 0.06 * Math.sin(a),
        y,
        0.072 * Math.cos(a),
        [
          [-0.101, 0.024],
          [-0.08, 0.055],
          [0.022, 0.064],
          [0.066, 0.031],
          [0.08, 0.008],
        ],
        hue,
        S.Linen,
        7,
      )
    }
  }
}
export function cord(b: Joinery, span: number, drop: number) {
  const pt = (i: number): XYZ => [(i / 20 - 0.5) * span, -drop * Math.sin((Math.PI * i) / 20), 0]
  for (let i = 0; i < 20; i++) b.beam(pt(i), pt(i + 1), 0.025, pole, S.Bamboo, true)
}
function painted() {
  const c = document.createElement('canvas')
  c.width = 1024
  c.height = 1536
  const g = c.getContext('2d')!
  const cloth = [
    '#d2b37e',
    '#762924',
    '#ddd0ac',
    '#a34125',
    '#244447',
    '#d3b789',
    '#a76d2d',
    '#5f332c',
    '#47503d',
    '#923324',
    '#c79763',
    '#485f6a',
  ]
  for (const [index, label] of signs.entries()) {
    g.save()
    g.translate((index % 4) * 256, Math.floor(index / 4) * 512)
    const dark = [0, 2, 5, 10].includes(index)
    const ink = dark ? '#372319' : '#fcdfaa'
    const trim = dark ? '#8b3725' : '#deb97e'
    g.fillStyle = cloth[index]
    g.fillRect(0, 0, 256, 512)
    g.strokeStyle = trim
    g.lineWidth = 7
    g.strokeRect(11, 11, 234, 490)
    g.lineWidth = 2
    g.strokeRect(19, 20, 218, 472)
    for (const x of [33, 223])
      for (const y of [36, 476]) {
        g.beginPath()
        g.moveTo(x - 8, y)
        g.lineTo(x, y - 8)
        g.lineTo(x + 8, y)
        g.lineTo(x, y + 8)
        g.closePath()
        g.stroke()
      }
    if (label.length === 1) {
      g.strokeStyle = trim
      g.lineWidth = 5
      g.beginPath()
      g.ellipse(128, 253, 99, 118, 0, 0, tau)
      g.stroke()
      for (const h of [84, 425])
        for (const r of [25, 13]) {
          g.beginPath()
          g.ellipse(128, h, r, r * 0.86, 0, 0, tau)
          g.stroke()
        }
    }
    g.fillStyle = ink
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.font = 'bold 177px "STKaiti","Kaiti SC",KaiTi,"Songti SC",serif'
    for (let j = 0; j < label.length; j++)
      g.fillText(label[j], 128, label.length === 1 ? 262 : 158 + j * 204, 184)
    g.restore()
  }
  const tex = new T.CanvasTexture(c)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 8
  return tex
}
export function bannerStore(p: Pen, stage: Fixtures) {
  const paper = painted()
  const mat = new T.MeshStandardMaterial({ map: paper, side: T.DoubleSide, roughness: 0.77 })
  mat.onBeforeCompile = (s) => {
    s.uniforms.breeze = p.uniforms.seconds
    s.vertexShader =
      'uniform float breeze;varying float fold;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `
     #include <begin_vertex>
     float phase=breeze*1.43+instanceMatrix[3].x*.73+instanceMatrix[3].z*.31;
     float edge=pow(clamp(.51-.498*position.y,0.,1.),1.31);
     float t=position.x*13.8+sin(2.1*position.y-phase)+phase;
     transformed.z+=.065*sin(t)*edge+edge*(.078+.104*sin(phase+position.y*3.));
     transformed.x+=.096*edge*sin(.74*phase);
     fold=sin(t)*.133+.88;
   `,
      )
    s.fragmentShader =
      'varying float fold;\n' +
      s.fragmentShader.replace(
        '#include <map_fragment>',
        `
     vec2 clothUV=vMapUv;
     if(!gl_FrontFacing)clothUV.x=(floor(clothUV.x*4.)+1.-fract(clothUV.x*4.))*.25;
     diffuseColor*=texture2D(map,clothUV);
     diffuseColor.rgb*=fold;`,
      )
  }
  stage.material(mat, paper)
  function flagGeometry(i: number) {
    const g = new T.PlaneGeometry(0.923, 1.97, 10, 15)
    const uv = g.getAttribute('uv')
    for (let j = 0; j < uv.count; j++) {
      uv.setXY(
        j,
        ((i % 4) + 0.008 + uv.getX(j) * 0.984) / 4,
        (2 - Math.floor(i / 4) + 0.004 + uv.getY(j) * 0.992) / 3,
      )
    }
    return g
  }
  return (at: Location, i: number, k = 1) => {
    stage.stamp(
      '懸幡' + i,
      at,
      () => {},
      210,
      k,
      k,
      k,
      '#ffffff',
      true,
      mat,
      () => flagGeometry(i),
    )
    stage.stamp(
      '幡竿',
      at,
      (b) => {
        b.beam([-0.62, 1.077, 0.008], [0.62, 1.077, 0.008], 0.043, '#442714', S.Wood, true)
        for (let j = 0; j < 5; j++)
          b.box((j - 2) * 0.201, 1.034, 0, 0.059, 0.128, 0.027, thread, S.Linen)
        for (const s of [-1, 1]) {
          b.ball(s * 0.62, 1.077, 0.008, 0.087, 0.087, 0.087, gold, S.Brass)
          b.beam([s * 0.42, -0.936, 0], [s * 0.42, -1.124, 0], 0.013, straw, S.Linen)
        }
      },
      185,
      k,
    )
  }
}
