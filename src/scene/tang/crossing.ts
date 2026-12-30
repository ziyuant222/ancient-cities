import * as T from 'three'
import type { Pen } from '../pen'
import type { Site } from '../../types'
import { Joinery, coating, Surface as S, type XYZ } from './joinery'
import { randomSource } from '../geometry'

const span = 26.6
const signs = [-1, 1]
const timber = '#684331',
  edge = '#553521',
  paint = '#833923',
  clay = '#785c47',
  soot = '#35251d'
const brow = (z: number) => 0.119 + 1.724 * Math.max(0, Math.cos((z / span) * Math.PI)) ** 1.397

// The excavated ends were corbelled brickwork and stone bases for upright
// timbers. The camber, rail section and joints above the bank are conjectural.
function abutment(b: Joinery, x: number, width: number, count: number) {
  const separation = (width - 1.22) / (count - 1)
  for (const s of signs) {
    const z = s * 6.14
    const top = brow(z) - 0.304
    for (let row = 0; row < 6; row++) {
      const v = 0.658 + row * 0.037
      b.box(
        x,
        0.12 + row * 0.118,
        s * (6.69 - 0.017 * row),
        width + 0.172,
        0.114,
        v,
        row % 2 ? '#766351' : '#806b55',
        S.Brick,
      )
    }
    b.box(x, 0.757, s * 6.58, width + 0.271, 0.119, 1.056, '#948067', S.Stone)
    for (let j = 0; j < count; j++) {
      const u = x + (j - (count - 1) / 2) * separation
      b.box(u, 0.218, z, 0.804, 0.274, 0.947, '#675d50', S.Stone)
      b.lathe(
        u,
        0.333,
        z,
        [
          [0, 0.329],
          [0.053, 0.319],
          [0.091, 0.211],
        ],
        '#897460',
        S.Stone,
        14,
      )
      b.post(u, (top + 0.291) / 2, z, 0.386, top - 0.279, edge)
      b.box(u, top - 0.118, z, 0.577, 0.209, 0.633, timber)
      b.box(u, top - 0.043, z, 0.617, 0.133, 1.153, edge)
    }
    b.box(x, top + 0.014, z, width + 0.171, 0.227, 0.459, timber)
    // Small stone cheek courses turn the bank in behind the abutment.
    for (const side of signs) {
      const k = x + (side * width) / 2
      for (let j = 0; j < 7; j++) {
        const Z = s * (7 + j * 0.871),
          h = Math.max(0.09, brow(Z) - 0.19)
        b.box(k, h / 2, Z, 0.261, h, 0.871, '#79644f', S.Brick)
        b.box(k, h - 0.021, Z, 0.346, 0.091, 0.895, '#8c795f', S.Stone)
      }
    }
  }
  for (let i = 0; i < count; i++) {
    const X = x + (i - (count - 1) / 2) * separation
    for (let j = 0; j < 10; j++) {
      const z = span * (j / 10 - 0.5),
        Z = z + span / 10
      b.beam([X, brow(z) - 0.253, z], [X, brow(Z) - 0.253, Z], 0.32, edge, S.Wood, false, 0.382)
    }
  }
}

function barrier(b: Joinery, x: number, sign: number) {
  const n = 14
  for (let j = 0; j <= n; j++) {
    const z = (j / n - 0.5) * span,
      y = brow(z)
    const last = j === 0 || j === n
    const w = last ? 0.204 : 0.148
    const crown = last ? 1.187 : 1.067
    b.post(x, y + crown / 2 - 0.067, z, w, crown + 0.136, paint)
    b.lathe(
      x,
      y + crown - 0.017,
      z,
      [
        [0, 0.124],
        [0.048, 0.122],
        [0.077, 0.083],
        [0.111, 0.101],
        [0.146, 0.079],
        [0.172, 0.056],
        [0.206, 0.013],
      ],
      last ? timber : paint,
      S.Wood,
      14,
      w / 0.16,
    )
    b.box(x, y + 0.109, z, w * 1.35, 0.235, w * 1.35, timber)
    b.box(x, y + 0.231, z, w * 1.46, 0.039, w * 1.46, edge)
    b.box(x, y + 0.891, z, w * 1.45, 0.091, w * 1.43, edge)
    if (j === n) continue
    const Z = z + span / n,
      Y = brow(Z)
    const pt = (u: number, h: number): XYZ => [
      x + (h > 0.3 ? sign * 0.014 : 0),
      y * (1 - u) + Y * u + h,
      z * (1 - u) + Z * u,
    ]
    b.beam(pt(0, -0.153), pt(1, -0.153), 0.298, edge, S.Wood, false, 0.332)
    b.beam(pt(0, 0.094), pt(1, 0.094), 0.176, timber, S.Wood, false, 0.181)
    for (const h of [0.273, 0.758, 0.948])
      b.beam(pt(0, h), pt(1, h), h > 0.8 ? 0.112 : 0.084, paint, S.Wood, h > 0.8)
    b.beam(pt(0.081, 0.303), pt(0.5, 0.721), 0.064, paint)
    b.beam(pt(0.5, 0.721), pt(0.919, 0.303), 0.064, paint)
    for (const v of [0.207, 0.793]) b.beam(pt(v, 0.783), pt(v, 0.917), 0.068, edge)
    b.box(x + sign * 0.104, y + 0.069, z, 0.063, 0.081, 0.048, soot, S.Leather)
  }
}

function boards(b: Joinery, x: number, width: number, seed: number) {
  const wood = ['#936447', '#8c644b', '#855d42', '#966d53', '#885d43', '#77503b', '#96704d']
  const rng = randomSource(seed)
  const n = 84,
    step = span / n
  for (let j = 0; j < n; j++) {
    const z = span * ((j + 0.5) / n - 0.5)
    const dz = brow(z + step / 2) - brow(z - step / 2)
    const a = -Math.atan2(dz, step),
      length = Math.hypot(dz, step)
    const joint = ((j % 3) - 1) * 0.263 * width
    for (const dir of signs) {
      const w = width * 0.5 - dir * joint
      const X = x + joint + dir * w * 0.5
      const y = brow(z)
      b.box(
        X,
        y - 0.081,
        z,
        w - 0.012,
        0.149,
        length - 0.008,
        wood[Math.floor(rng() * wood.length)],
        S.Wood,
        0,
        a,
      )
      b.box(X, y - 0.137, z, w, 0.113, length + 0.016, soot, S.Wood, 0, a)
      // Low chamfer on the leading edge catches a separate line of light.
      b.box(
        X,
        y - 0.0147,
        z,
        w - 0.024,
        0.017,
        length - 0.038,
        wood[1 + Math.floor(rng() * 4)],
        S.Wood,
        0,
        a,
      )
      if (j % 2 === 0)
        b.post(x + dir * (width / 2 - 0.429), y - 0.007, z, 0.029, 0.016, edge, S.Leather)
    }
  }
}

export function zhuqueBridges(p: Pen, f: Site) {
  const detail = new Joinery(),
    far = new Joinery()
  for (const i of [-2, -1, 0, 1, 2]) {
    const x = i * 17,
      w = i === 0 ? 12 : 8
    const [u, y, v] = p.world(x, 0, 0),
      k = p.base.s
    p.ground.bridges.push({
      x: u,
      z: v,
      width: k * w,
      len: k * span,
      angle: p.base.a,
      high: (t) => y + k * brow(t * span),
    })
    for (const sign of signs) p.block(x + sign * (w / 2 - 0.137), 0, 0.193, span)
    const X = (w * Math.abs(Math.cos(p.base.a)) + span * Math.abs(Math.sin(p.base.a))) * 0.5 * k
    const Z = (span * Math.abs(Math.cos(p.base.a)) + w * Math.abs(Math.sin(p.base.a))) * 0.5 * k
    p.skyline.raise(u - X, v - Z, u + X, v + Z, y + k * 3.27)
    if (!p.textures) continue
    abutment(detail, x, w, i === 0 ? 5 : 4)
    boards(detail, x, w, 701 + i)
    for (const sign of signs) barrier(detail, x + sign * (w / 2 - 0.137), sign)
    for (let j = 0; j < 8; j++) {
      const z = span * (j / 8 - 0.5),
        Z = z + span / 8
      far.beam([x, brow(z) - 0.176, z], [x, brow(Z) - 0.176, Z], w, clay, S.Wood, false, 0.363)
      for (const sign of signs) {
        const X = x + sign * (w / 2 - 0.136)
        far.beam([X, brow(z) + 0.739, z], [X, brow(Z) + 0.739, Z], 0.223, paint)
      }
    }
  }
  if (!p.textures) return
  const mat = coating(p),
    front = detail.finish(),
    back = far.finish()
  const mesh = new T.Mesh(front, mat)
  const { x, y, z, a, s } = p.base
  mesh.rotation.y = a
  mesh.position.set(x, y, z)
  mesh.scale.setScalar(s)
  mesh.name = '朱雀大街五桥'
  mesh.castShadow = mesh.receiveShadow = true
  p.group.add(mesh)
  p.siteOf.set(mesh, new Map([[0, f.id]]))
  p.stats.instances++
  p.extensions.push({
    update(camera) {
      mesh.geometry =
        mesh.position.distanceToSquared(camera.position) < (226 * s) ** 2 ? front : back
    },
    dispose() {
      front.dispose()
      back.dispose()
      mat.dispose()
    },
  })
}
