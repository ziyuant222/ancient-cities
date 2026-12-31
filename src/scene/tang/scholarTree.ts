import * as T from 'three'
import { randomSource } from '../geometry'
import { Joinery, Surface as S, type XYZ } from './joinery'

// These are growth habits of the existing broadleaf planting, not additional
// historical species. Only three reusable templates are sent to the renderer.
export const treeVariants = 3
type Spray = { at: XYZ; angle: number; width: number; rise: number; bow: number; shade: number }
type Lobe = { sprays: Spray[] }

// Leaves use a crown-centred frame; the trunk and every leaf attachment share
// the same physical coordinates before this final conversion. All LODs use it.
export const crownFrame = { width: 7, height: 6, base: 7 }

function foliage(lobes: Lobe[], level: number) {
  const xyz: number[] = [],
    normals: number[] = [],
    colors: number[] = [],
    uv: number[] = [],
    indices: number[] = []
  const steps = level === 2 ? 1 : 2
  for (const lobe of lobes)
    for (const spray of lobe.sprays.slice(0, [12, 4, 2][level])) {
      const { at, angle, width, rise, bow, shade } = spray
      const sn = Math.sin(angle),
        cs = Math.cos(angle),
        start = xyz.length / 3
      for (let row = 0; row <= steps; row++)
        for (let col = 0; col <= steps; col++) {
          const u = col / steps,
            t = row / steps,
            side = (u - 0.5) * width
          // A cupped spray, not a flat billboard: the centre leans away from
          // its twig and the shoulders droop. Crossed cups enclose each lobe.
          const arch = Math.sin(t * Math.PI),
            out = bow * (Math.sin(u * Math.PI) * arch + t * 0.22)
          const x = at[0] + cs * side + sn * out,
            y = at[1] + rise * t + arch * 0.14 - Math.abs(u - 0.5) * arch * 0.23,
            z = at[2] - sn * side + cs * out
          xyz.push(
            x / crownFrame.width,
            (y - crownFrame.base) / crownFrame.height,
            z / crownFrame.width,
          )
          uv.push(u, t)
          // Normals belong to the lobe volume, not its card plane. Small
          // colour changes retain shaded interiors without a plastic shell.
          const n = new T.Vector3(
            cs * side + sn * 0.43,
            0.3 + t * 0.9,
            -sn * side + cs * 0.43,
          ).normalize()
          normals.push(n.x, n.y, n.z)
          const light = shade * (0.72 + 0.28 * t)
          colors.push(light * (0.96 + t * 0.07), light, light * (0.84 + t * 0.08))
          if (row && col) {
            const k = start + row * (steps + 1) + col
            indices.push(k - steps - 2, k - steps - 1, k, k - steps - 2, k, k - 1)
          }
        }
    }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
  geo.setAttribute('normal', new T.Float32BufferAttribute(normals, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setIndex(indices)
  geo.computeBoundingSphere()
  return geo
}

export function scholarTree(variant = 0) {
  const form = ((Math.trunc(variant) % treeVariants) + treeVariants) % treeVariants
  const rng = randomSource(571238 + form * 9137)
  const b = new Joinery(),
    far = new Joinery(),
    lobes: Lobe[] = []
  const tau = Math.PI * 2
  const bark = '#584b3d',
    tip = '#6b5d43'
  const branch = (a: XYZ, q: XYZ, w: number, W: number, structural = false) => {
    const A = new T.Vector3(...a),
      D = new T.Vector3(...q).sub(A)
    const u = new T.Vector3(0, 0, 1).cross(D).normalize()
    const v = new T.Vector3().crossVectors(u, D).normalize()
    const pos = new T.Vector3(),
      angle = rng() * tau
    const sweep = (t: number, k: number): XYZ => {
      const alpha = t * tau,
        r = (w * (1 - k) + k * W) * (1 + 0.1 * Math.sin(3 * alpha + angle)),
        sag = w * Math.sin(k * Math.PI)
      pos.copy(A).addScaledVector(D, k)
      pos.addScaledVector(u, r * Math.cos(alpha) + sag * 0.48)
      pos.addScaledVector(v, r * Math.sin(alpha) - sag * 0.31)
      return [pos.x, pos.y, pos.z]
    }
    b.grid(w > 0.1 ? 9 : 5, w > 0.1 ? 3 : 2, sweep, w > 0.075 ? bark : tip, S.Wood)
    if (structural) far.grid(4, 1, sweep, bark, S.Wood)
  }
  const lean: XYZ = [
    [0.16, 0, -0.13],
    [-0.28, 0, 0.18],
    [0.29, 0, 0.12],
  ][form] as XYZ
  const fork = [2.8, 3.35, 2.45][form]
  const joint: XYZ = [lean[0], fork, lean[2]],
    leader: XYZ = [lean[0] * 1.8, 6.45, lean[2] * 1.8]
  branch([0, -0.35, 0], [lean[0] * 0.2, 1.25, lean[2] * 0.2], 0.28, 0.21, true)
  branch([lean[0] * 0.2, 1.25, lean[2] * 0.2], joint, 0.215, 0.17, true)
  branch(joint, leader, 0.17, 0.075, true)
  for (let i = 0; i < 6; i++) {
    const angle = i * 2.398 + form * 0.43
    branch(
      [Math.sin(angle) * 0.1, 0.38, Math.cos(angle) * 0.1],
      [Math.sin(angle) * 0.64, -0.12, Math.cos(angle) * 0.64],
      0.105,
      0.035,
    )
  }
  for (let i = 0; i < 9; i++) {
    const a = i * 2.398 + rng() * 0.32 + form * 0.71,
      sn = Math.sin(a),
      cs = Math.cos(a),
      upper = i >= 6
    const radius = (upper ? 0.85 : [1.88, 1.6, 2.12][form]) * (0.86 + rng() * 0.22)
    const height = (upper ? 6.56 : 4.08 + (i % 3) * 0.52) + rng() * 0.35 + (form === 1 ? 0.3 : 0)
    const pivot: XYZ = upper ? leader : [joint[0], fork + i * 0.21, joint[2]]
    const mid: XYZ = [pivot[0] + sn * radius * 0.54, height - 0.64, pivot[2] + cs * radius * 0.54]
    const end: XYZ = [sn * radius + lean[0], height, cs * radius + lean[2]]
    branch(pivot, mid, upper ? 0.064 : 0.105, 0.054)
    branch(mid, end, 0.055, 0.018)
    // Only the six exposed primary forks survive at medium/far range. Their
    // tapered triangular sections meet the same leaf roots; hidden twigwork
    // must not multiply the city-wide distant-tree triangle cost.
    if (!upper)
      far.grid(
        3,
        1,
        (u, t) => {
          const r = 0.105 * (1 - t) + 0.018 * t
          return [
            pivot[0] + (end[0] - pivot[0]) * t + Math.cos(u * tau) * r,
            pivot[1] + (end[1] - pivot[1]) * t,
            pivot[2] + (end[2] - pivot[2]) * t + Math.sin(u * tau) * r,
          ]
        },
        bark,
        S.Wood,
      )
    const rise = (upper ? 2.15 : 2.28) + rng() * 0.28,
      width = (upper ? 2.32 : 2.57) + rng() * 0.2
    const sprays: Spray[] = []
    const frame = a + rng() * 0.5
    // The first two broad, perpendicular sprays carry the distant silhouette.
    // Medium detail adds two diagonal cups; near detail adds eight twig tufts.
    // None of the levels regenerates a different crown or changes its frame.
    for (let j = 0; j < 12; j++) {
      const angle =
        frame + (j < 2 ? (j * Math.PI) / 2 : j < 4 ? ((j - 1.5) * Math.PI) / 2 : j * 2.398)
      const fine = j >= 4,
        reach = fine ? 0.36 + rng() * 0.2 : 0
      const at: XYZ = [
        end[0] + Math.sin(angle) * reach,
        end[1] + (fine ? 0.34 + rng() * 0.64 : 0),
        end[2] + Math.cos(angle) * reach,
      ]
      if (fine && j % 2 === 0) branch(end, at, 0.023, 0.006)
      sprays.push({
        at,
        angle,
        width: width * (fine ? 0.58 : 1),
        rise: rise * (fine ? 0.66 : 1 - (j % 2) * 0.065),
        bow: fine ? 0.28 : 0.42,
        shade: 0.87 + rng() * 0.18,
      })
    }
    lobes.push({ sprays })
  }
  const canopies = [0, 1, 2].map((level) => foliage(lobes, level))
  return { leaves: canopies[0], canopies, branches: b.finish(), stems: far.finish() }
}
