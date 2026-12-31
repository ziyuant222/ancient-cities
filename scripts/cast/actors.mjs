/**
 * Original cast of adults. The same sliders move body, joint helpers and face.
 * Sizes are art direction for a crowd, not population estimates. Units are metres.
 */
import { body, joint, BASE, WEIGHTS } from './boris/mh.mjs'
import { relaxed } from './boris/pose.mjs'
import { V } from './boris/geo.mjs'

export const cast = {
  //                 age, height, build, mass, skin page, sculpt adjustments
  shawl: [
    26,
    1.604,
    0.41,
    0.51,
    1,
    {
      'head/head-round': 0.34,
      'eyes/scale-incr': 0.235,
      'eyes/eye-eyefold-up': 0.174,
      'cheek/volume-incr': 0.14,
      'chin/chin-height-incr': -0.14,
      'mouth/mouth-angles-up': 0.42,
      'nose/nose-scale-horiz-incr': -0.155,
      'mouth/mouth-upperlip-volume-incr': 0.17,
    },
  ],
  skirt: [
    38,
    1.571,
    0.38,
    0.59,
    1,
    {
      'head/head-oval': 0.61,
      'head/head-age-incr': 0.18,
      'eyes/height2-incr': -0.16,
      'eyes/trans-out': 0.11,
      'chin/chin-width-incr': 0.28,
      'cheek/bones-incr': 0.24,
      'nose/nose-curve-convex': 0.18,
      'mouth/mouth-scale-horiz-incr': 0.29,
      'mouth/mouth-angles-up': 0.09,
    },
  ],
  weaver: [
    51,
    1.545,
    0.4,
    0.62,
    1,
    {
      'head/head-square': 0.58,
      'head/head-age-incr': 0.43,
      'eyes/bag-incr': 0.24,
      'cheek/volume-incr': 0.26,
      'mouth/mouth-laugh-lines-in': 0.26,
      'chin/chin-height-incr': 0.14,
      'nose/nose-width2-incr': 0.34,
    },
  ],
  lute: [
    23,
    1.635,
    0.49,
    0.47,
    1,
    {
      'head/head-diamond': 0.36,
      'eyes/scale-incr': 0.156,
      'eyes/corner2-up': 0.18,
      'chin/chin-width-incr': -0.23,
      'nose/nose-point-up': 0.12,
      'mouth/mouth-angles-up': 0.51,
      'mouth/mouth-upperlip-volume-incr': 0.17,
    },
  ],
  official: [
    34,
    1.722,
    0.53,
    0.51,
    0,
    { 'head/head-rectangular': 0.21, 'eyes/scale-incr': 0.05, 'chin/chin-width-incr': 0.12 },
  ],
  porter: [
    33,
    1.681,
    0.72,
    0.49,
    0,
    {
      'head/head-square': 0.56,
      'cheek/bones-incr': 0.2,
      'chin/chin-width-incr': 0.29,
      'eyes/corner1-up': 0.12,
      'nose/nose-width3-incr': 0.26,
      'mouth/mouth-angles-up': 0.21,
    },
  ],
  trader: [
    45,
    1.698,
    0.58,
    0.62,
    3,
    { 'head/head-oval': 0.25, 'nose/nose-scale-depth-incr': 0.12, 'eyes/scale-incr': 0.08 },
  ],
  elder: [
    64,
    1.666,
    0.44,
    0.52,
    2,
    {
      'head/head-rectangular': 0.4,
      'head/head-age-incr': 0.39,
      'eyes/bag-incr': 0.23,
      'nose/nose-point-width-incr': 0.25,
      'mouth/mouth-angles-up': 0.12,
    },
  ],
  guard: [
    31,
    1.783,
    0.68,
    0.56,
    0,
    {
      'head/head-square': 0.37,
      'eyes/bag-incr': 0.15,
      'chin/chin-width-incr': 0.39,
      'mouth/mouth-scale-horiz-incr': 0.12,
    },
  ],
  scribe: [
    24,
    1.677,
    0.44,
    0.47,
    0,
    {
      'head/head-invertedtriangular': 0.357,
      'eyes/height2-incr': 0.2,
      'chin/chin-width-incr': -0.15,
      'mouth/mouth-angles-up': 0.15,
    },
  ],
  boatman: [
    48,
    1.691,
    0.66,
    0.53,
    0,
    {
      'head/head-triangular': 0.42,
      'nose/nose-width3-incr': 0.22,
      'head/head-age-incr': 0.27,
      'nose/nose-scale-horiz-incr': 0.18,
      'mouth/mouth-angles-up': 0.12,
    },
  ],
}

export function fit(id) {
  const [age, H, muscle, weight, page, face] = cast[id]
  const woman = page === 1
  const spec = {
    male: woman ? 0 : 1,
    age,
    muscle,
    weight,
    face,
    cup: 0.37,
    ideal: 0.18,
    race: page === 3 ? { asian: 0.48, caucasian: 0.52 } : { asian: 1 },
  }
  // Height morphs preserve the skull better than scaling the entire body.
  const sample = (height) =>
    relaxed(body({ ...spec, height }), { spread: 14, elbow: 12, curl: 0.295 })
  const stature = ({ v }) => {
    let h = 0
    for (let i = 1; i < 13380 * 3; i += 3) h = Math.max(h, v[i])
    return h
  }
  const { v, J } = sample((H - stature(sample(0))) / 0.72)
  const k = H / stature({ v })
  for (let i = 0; i < v.length; i++) v[i] *= k
  J.forEach((p) => p.forEach((x, i) => (p[i] = x * k)))
  // Relax the thenar web from the open hand of the T-pose. Leave the
  // fingertips at full length and bring the thumb closer to the index.
  for (const side of ['l', 'r']) {
    const center = joint(v, side + '-finger-1-1')
    for (let b = 1; b <= 3; b++)
      for (const [i, w] of WEIGHTS.fingers['thumb_0' + b + '_' + side]) {
        const x = i * 3,
          y = v[x + 1] - center[1],
          z = v[x + 2] - center[2]
        v[x + 1] += w * (-0.053 * y + 0.32 * z)
        v[x + 2] += w * (-0.32 * y - 0.053 * z)
      }
  }
  const point = (i) => Array.from(v.subarray(3 * i, 3 * i + 3))
  const eyes = ['l-eye', 'r-eye'].map((g) => joint(v, g))
  const fingers = new Map()
  const fing = ['l', 'r'].map((side, j) => {
    const bend = Array.from({ length: 2 }, (_, b) =>
      [2, 3, 4, 5].map((f) => joint(v, side + '-finger-' + f + '-' + (b + 1))),
    )
    for (const digit of ['index', 'middle', 'ring', 'pinky']) {
      for (let b = 1; b <= 3; b++)
        for (const [i, w] of WEIGHTS.fingers[digit + '_0' + b + '_' + side]) {
          const e = fingers.get(i) ?? [0, 0]
          e[b > 1 ? 1 : 0] += w
          fingers.set(i, e)
        }
    }
    const [m, p] = bend.map((row) => row.reduce((a, x) => V.add(a, x, 0.25), [0, 0, 0]))
    const axis = V.norm(V.sub(bend[0][0], bend[0][3]))
    if (V.dot(V.cross(axis, V.sub(m, J[j ? 13 : 9])), [j ? -1 : 1, 0, 0]) < 0)
      axis.forEach((a, i) => (axis[i] = -a))
    return [m, p, axis]
  })
  // Upper and lower lips meet at a stable row in the common topology.
  const lip = V.mix(point(474), point(523), 0.5)
  const skin = new Map()
  for (const f of BASE.groups.body) for (const [i, uv] of f) skin.set(i, uv)
  return {
    id,
    H,
    J,
    eyes,
    fing,
    page,
    woman,
    age,
    point,
    fingers,
    lip,
    skin,
    shoulder: J[7][1],
    neck: J[4][1],
    hip: J[14][1],
    breadth: J[11][0],
    waist: J[3][1],
    seed: Object.keys(cast).indexOf(id) * 13.711 + 2.43,
  }
}
