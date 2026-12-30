import { equine } from './equine'
import { Animal, through } from './animal'
import { Surface as S, coating, type XYZ } from './joinery'
import { randomSource } from '../geometry'
import type { Pen } from '../pen'

const tau = 2 * Math.PI,
  cos = Math.cos,
  sin = Math.sin,
  sides = [-1, 1]
const bay = '#c59d7e',
  mane = '#30261f',
  hide = '#4b2b21',
  raw = '#986944',
  brass = '#c4904e',
  velvet = '#923825',
  braid = '#d6a55b',
  dark = '#2e2422'
const pelt = S.Hair
const raised = (x: number, m: number, w: number) => Math.exp(-((x - m) ** 2) / (w * w))

const back = through([
  [-0.917, 0.014, 1.247, 1.182],
  [-0.872, 0.17, 1.398, 1.014],
  [-0.776, 0.289, 1.5, 0.946],
  [-0.622, 0.321, 1.552, 0.912],
  [-0.447, 0.295, 1.525, 0.936],
  [-0.321, 0.273, 1.498, 0.852],
  [-0.187, 0.319, 1.48, 0.794],
  [0.014, 0.346, 1.476, 0.776],
  [0.217, 0.332, 1.533, 0.801],
  [0.346, 0.288, 1.589, 0.827],
  [0.494, 0.259, 1.548, 0.834],
  [0.593, 0.224, 1.439, 0.899],
  [0.681, 0.167, 1.313, 1.008],
  [0.722, 0.067, 1.27, 1.094],
  [0.735, 0.007, 1.21, 1.194],
])

const crest = through([
  [1.139, 0.48, 0.172, 0.182],
  [1.278, 0.491, 0.204, 0.224],
  [1.416, 0.516, 0.224, 0.284],
  [1.53, 0.567, 0.213, 0.26],
  [1.668, 0.647, 0.169, 0.222],
  [1.791, 0.734, 0.151, 0.186],
  [1.894, 0.812, 0.123, 0.148],
  [1.971, 0.886, 0.096, 0.119],
  [2.03, 0.921, 0.07, 0.092],
  [2.051, 0.967, 0.021, 0.048],
])

const skull = through([
  [1.47, 1.22, 0.04, 0.054],
  [1.498, 1.23, 0.075, 0.102],
  [1.549, 1.218, 0.086, 0.119],
  [1.596, 1.199, 0.091, 0.105],
  [1.643, 1.147, 0.083, 0.091],
  [1.722, 1.097, 0.092, 0.101],
  [1.783, 1.026, 0.113, 0.146],
  [1.853, 0.99, 0.132, 0.168],
  [1.918, 0.996, 0.122, 0.154],
  [1.994, 0.982, 0.097, 0.111],
  [2.039, 0.955, 0.07, 0.064],
  [2.055, 0.949, 0.011, 0.011],
])

const fore = through([
  [1.412, 0.392, 0.08, 0.087],
  [1.261, 0.427, 0.124, 0.16],
  [1.107, 0.41, 0.126, 0.161],
  [0.942, 0.41, 0.105, 0.127],
  [0.837, 0.417, 0.081, 0.107],
  [0.734, 0.448, 0.065, 0.082],
  [0.606, 0.466, 0.049, 0.059],
  [0.528, 0.477, 0.056, 0.062],
  [0.46, 0.473, 0.046, 0.048],
  [0.302, 0.455, 0.035, 0.043],
  [0.199, 0.449, 0.047, 0.054],
  [0.144, 0.466, 0.034, 0.044],
  [0.097, 0.496, 0.046, 0.052],
  [0.074, 0.511, 0.052, 0.061],
])
const hind = through([
  [1.422, -0.639, 0.112, 0.121],
  [1.251, -0.633, 0.149, 0.226],
  [1.056, -0.591, 0.151, 0.227],
  [0.905, -0.525, 0.134, 0.157],
  [0.822, -0.507, 0.104, 0.141],
  [0.711, -0.592, 0.082, 0.125],
  [0.593, -0.683, 0.061, 0.082],
  [0.519, -0.742, 0.057, 0.084],
  [0.461, -0.724, 0.044, 0.056],
  [0.312, -0.707, 0.038, 0.043],
  [0.198, -0.704, 0.047, 0.058],
  [0.145, -0.685, 0.039, 0.044],
  [0.097, -0.655, 0.048, 0.059],
  [0.074, -0.643, 0.055, 0.062],
])

// Local +Z points towards the muzzle. Angles begin at the dorsal line.
// The withers, back, croup, girth and brisket have independent contours.
function trunk(b: Animal, near: boolean) {
  if (!near)
    b.grid(
      15,
      15,
      (u, v) => {
        const [z, w, top, low] = back(v),
          a = tau * u
        const r = 0.5 + 0.5 * cos(a)
        const shoulder = 0.051 * raised(z, 0.425 + 0.327 * (r - 0.42), 0.12) * raised(r, 0.48, 0.36)
        const haunch = 0.024 * raised(z, -0.55, 0.19) * raised(r, 0.38, 0.4)
        return [sin(a) * (w + shoulder + haunch), low + (top - low) * r, z]
      },
      bay,
      pelt,
      (u, v) => 0.798 + 0.186 * cos(tau * u) - 0.156 * raised(v, 0.55, 0.112),
    )
  const tail = through([
    [1.452, -0.843, 0.048, 0.056],
    [1.39, -0.919, 0.056, 0.062],
    [1.224, -0.975, 0.048, 0.048],
    [0.99, -1.009, 0.051, 0.057],
    [0.739, -1.014, 0.039, 0.044],
    [0.569, -1.032, 0.032, 0.037],
    [0.438, -1.051, 0.005, 0.007],
  ])
  b.mark(0)
  b.grid(
    near ? 16 : 7,
    near ? 21 : 8,
    (u, v) => {
      const [y, z, w, d] = tail(v)
      return [w * sin(u * tau), y, z + cos(tau * u) * d]
    },
    mane,
    pelt,
  )
  if (near) {
    const rng = randomSource(38141)
    for (let j = 0; j < 304; j++) {
      const a = rng() * tau,
        k = 0.425 + rng() * 0.997
      const length = 0.847 + 0.267 * rng(),
        width = 0.0031 + rng() * 0.007
      const twist = rng() - 0.5,
        stray = j % 5 === 0 ? 1.71 : 1
      b.grid(
        1,
        20,
        (u, v) => {
          const t = a + 0.34 * sin(4 * v + a * 13) + 1.19 * twist * v
          const [y, z, w, d] = tail(Math.min(1, v * length))
          const r = (0.079 + 0.044 * sin(a * 23)) * v ** 1.7 * stray * k
          const edge = (u - 0.5) * width * (1 - 0.81 * v ** 3)
          return [
            (w * k + r) * sin(t) + edge * cos(a) + 0.017 * sin(9 * v + a) * v * v,
            y - Math.max(0, v * length - 0.811) * 0.693,
            z + cos(t) * (d * k + r) + edge * sin(a) + 0.021 * sin(7 * v + twist * 19) * v,
          ]
        },
        j % 6 === 0 ? '#5b4334' : j % 2 ? '#211a18' : '#3f2b23',
        pelt,
      )
    }
  }
  b.mark(6)
}

function head(b: Animal, near: boolean) {
  // The neck slopes forwards and narrows behind the poll.
  if (!near)
    b.grid(
      12,
      12,
      (u, v) => {
        const [y, z, w, d] = crest(v),
          t = u * tau
        return [w * sin(t) * (1 + 0.068 * cos(3 * t + 1.2 * v)), y, z + d * cos(t)]
      },
      bay,
      pelt,
      (u, v) => 0.792 + 0.184 * sin(v * Math.PI) - 0.133 * cos(u * tau),
    )
  const cheek = (u: number, v: number): XYZ => {
    const [y, z, w, d] = skull(v),
      a = u * tau
    return [(w + 0.012 * raised(y, 1.789, 0.05)) * sin(a), y, z + d * cos(a)]
  }
  b.grid(12, 14, cheek, bay, pelt, (_, v) => 0.44 + 0.546 * Math.min(1, v * 3.5))
  b.grid(
    near ? 8 : 3,
    near ? 24 : 9,
    (u, v) => {
      const t = 0.208 + 0.766 * v
      const [x, y, z] = cheek(
        (u - 0.5) * (0.038 + 0.0066 * sin(21 * v) + 0.051 * raised(v, 0.781, 0.1)),
        t,
      )
      return [x, y, z + 0.0024]
    },
    '#e7d5ae',
    S.Linen,
  )
  for (const sign of sides) {
    const x = sign * 0.108
    if (near) {
      b.ball(0.083 * sign, 1.574, 1.272, 0.036, 0.055, 0.068, '#2b1e19', S.Leather)
      b.ball(x, 1.912, 1.063, 0.05, 0.049, 0.07, '#2e211a', S.Leather)
      b.ball(0.124 * sign, 1.909, 1.066, 0.023, 0.032, 0.047, '#171211', S.Ceramic)
      b.ball(0.134 * sign, 1.917, 1.071, 0.005, 0.007, 0.006, '#eee1bc', S.Ceramic)
      b.grid(
        11,
        3,
        (u, v) => [
          sign * (0.104 + 0.02 * sin(u * Math.PI)),
          1.913 + (v * 0.011 + 0.014) * sin(u * Math.PI),
          1.027 + 0.08 * u,
        ],
        dark,
        pelt,
      )
      b.beam([0.069 * sign, 1.514, 1.29], [0.082 * sign, 1.533, 1.19], 0.006, dark, S.Leather, true)
    }
    b.grid(
      near ? 16 : 7,
      near ? 15 : 5,
      (u, v) => {
        const q = 0.031 * Math.pow(Math.max(0, sin(Math.PI * v)), 0.67) + 0.019 * (1 - v)
        return [
          sign * (0.059 + 0.061 * v + q * sin(tau * u)),
          1.993 + 0.177 * v,
          0.89 + 0.051 * v + q * cos(tau * u),
        ]
      },
      dark,
      pelt,
    )
    if (near)
      b.grid(
        7,
        7,
        (u, v) => [
          sign * (0.076 + 0.04 * v + 0.018 * sin(Math.PI * v) * (2 * u - 1)),
          2.033 + 0.114 * v,
          0.941 + 0.008 * v + 0.009 * (1 - v),
        ],
        '#977260',
        S.Leather,
      )
  }
  // Lay the roots along the nape. Comb each lock over the actual
  // cross-section at its height, varying its fall and tapered ends.
  const hair = (v: number, u: number, offset: number, bend: number): XYZ => {
    const [y] = crest(0.337 + v * 0.557)
    const Y = y + 0.043 - (0.237 - 0.046 * v) * u * u
    let lo = 0,
      hi = 1
    for (let i = 0; i < 10; i++) {
      const j = (lo + hi) * 0.5
      if (crest(j)[0] < Y) lo = j
      else hi = j
    }
    const [, z, w, d] = crest((lo + hi) * 0.5)
    const sweep = u * (1.498 + 0.194 * v) + bend * sin(u * Math.PI)
    const shell = 0.018 + offset + 0.027 * u + 0.011 * sin(u * 7 + v * 11)
    return [-(w + shell) * sin(sweep) - 0.002, Y, z - (d + shell) * cos(sweep)]
  }
  b.grid(
    near ? 13 : 4,
    near ? 51 : 10,
    (u, v) => hair(v, u * (0.826 + 0.091 * sin(7 * v)), 0, 0),
    mane,
    pelt,
  )
  if (near) {
    const rng = randomSource(6254)
    for (let i = 0; i < 382; i++) {
      const t = 0.01 + rng() * 0.971,
        length = 0.875 + rng() * 0.282 + 0.046 * sin(t * 17)
      const offset = 0.002 + rng() * 0.019,
        bend = (rng() - 0.5) * 0.253
      const drift = -0.153 * rng(),
        width = 0.0028 + rng() * 0.009
      b.grid(
        1,
        14,
        (u, v) => {
          const a =
            t + drift * v ** 2 + 0.013 * sin(5 * v + t * 25) + width * u * (1 - 0.822 * v * v)
          const [x, y, z] = hair(Math.max(0, a), v * length, offset, bend)
          return [x - 0.019 * v * v, y, z + 0.007 * sin(5 * v + i)]
        },
        i % 4 === 0 ? '#50392c' : i % 3 === 0 ? '#2c2019' : '#211916',
        pelt,
      )
    }
    for (let i = 0; i < 65; i++) {
      const x = (rng() - 0.5) * 0.114,
        length = 0.048 + rng() * 0.074
      const dx = rng() * 0.032 - 0.016
      b.grid(
        1,
        10,
        (u, v) => [
          x + u * 0.006 * (1 - 0.9 * v) + dx * v + 0.011 * sin(3 * v),
          2.049 + sin(4.37 * v) * 0.023 - v * v * length,
          0.939 + 0.191 * v ** 0.81 - 0.057 * v * v,
        ],
        i % 4 === 0 ? '#593e29' : '#241a17',
        pelt,
      )
    }
  }
  b.mark(5)
}

function leg(b: Animal, near: boolean, front: boolean, sign: number) {
  const x = sign * (front ? 0.163 : 0.181)
  // h, forward offset, half width, half depth. Hock points backwards,
  // carpus forwards. The pastern slopes down to a separate dark hoof.
  const outline = front ? fore : hind
  if (!near)
    b.grid(
      8,
      14,
      (u, v) => {
        const [y, z, w, d] = outline(v)
        return [x + sin(tau * u) * w * 1.062, y, z + d * cos(tau * u)]
      },
      bay,
      pelt,
      (u, v) => 0.813 + 0.139 * cos(u * tau) - 0.359 * v * v,
    )
  const z = front ? 0.514 : -0.642
  b.grid(
    near ? 14 : 7,
    4,
    (u, v) => {
      const a = u * tau,
        r = 0.062 - 0.017 * v
      return [x + sin(a) * r, 0.006 + v * 0.09, z + r * 1.38 * cos(a) + 0.028 * (1 - v)]
    },
    dark,
    S.Leather,
    (_, v) => 0.722 + 0.28 * v,
  )
  b.mark((front ? 3 : 1) + (sign > 0 ? 0 : 1))
}

function tack(b: Animal, near: boolean) {
  // Padded cloth follows the ribcage; the rider is seated between two
  // curved wooden bows. The bit and the two reins move with the head.
  const sheet = (u: number, v: number): XYZ => {
    const a = (u - 0.5) * 2.88
    return [
      0.381 * sin(a),
      1.193 + 0.329 * cos(a) + 0.062 * v ** 4,
      -0.38 + 0.706 * v - 0.032 * cos(a),
    ]
  }
  b.grid(near ? 28 : 11, near ? 13 : 4, sheet, velvet, S.Brocade)
  for (const v of [0.038, 0.943])
    b.grid(
      near ? 26 : 11,
      2,
      (u, k) => {
        const [x, y, z] = sheet(u, v + k * 0.024)
        return [x * 1.015, y + 0.003, z]
      },
      braid,
      S.Linen,
    )
  b.grid(
    near ? 24 : 10,
    near ? 18 : 6,
    (u, v) => {
      const a = (u - 0.5) * 1.76
      return [
        0.344 * sin(a),
        1.255 + 0.317 * cos(a) + 0.059 * Math.cos(v * tau),
        -0.289 + 0.514 * v,
      ]
    },
    hide,
    S.Leather,
  )
  for (const sign of sides) {
    b.grid(
      near ? 22 : 11,
      4,
      (u, v) => {
        const a = (u - 0.5) * 2.21
        return [
          0.277 * sin(a),
          1.363 + (0.237 + 0.071 * v) * cos(a),
          -0.039 + sign * (0.237 + 0.057 * v),
        ]
      },
      raw,
      S.Leather,
    )
    const x = sign * 0.143
    b.beam([sign * 0.229, 1.356, 0.076], [sign * 0.394, 0.961, 0.109], 0.041, hide, S.Leather)
    b.beam([sign * 0.431, 1.183, 0.086], [sign * 0.401, 0.933, 0.122], 0.024, hide, S.Leather)
    if (near) {
      b.grid(
        12,
        5,
        (u, v) => [
          sign * (0.401 + 0.086 * cos(u * Math.PI)),
          0.819 + 0.116 * sin(u * Math.PI),
          0.122 + (v - 0.5) * 0.025,
        ],
        brass,
        S.Brass,
      )
      b.box(0.402 * sign, 0.812, 0.123, 0.174, 0.017, 0.044, brass, S.Brass)
      const strap = [
        [-0.867, 1.212, 0.204],
        [-0.801, 1.214, 0.287],
        [-0.731, 1.223, 0.334],
        [-0.604, 1.27, 0.359],
        [-0.496, 1.308, 0.347],
        [-0.416, 1.319, 0.326],
        [-0.296, 1.341, 0.335],
        [0.215, 1.33, 0.343],
        [0.376, 1.29, 0.334],
        [0.536, 1.214, 0.317],
        [0.608, 1.19, 0.276],
        [0.697, 1.136, 0.177],
        [0.744, 1.13, 0.032],
        [0.752, 1.129, 0],
      ]
      for (let j = 1; j < strap.length; j++) {
        if (j === 7) continue
        const [z, y, w] = strap[j - 1],
          [Z, Y, W] = strap[j]
        b.beam([w * sign, y, z], [W * sign, Y, Z], 0.037, hide, S.Leather, false, 0.013)
        for (let i = 0; i < 3; i++) {
          const t = i / 3
          b.ball(
            sign * (w * (1 - t) + W * t + 0.006),
            y + (Y - y) * t,
            z + (Z - z) * t,
            0.021,
            0.028,
            0.029,
            brass,
            S.Brass,
          )
        }
      }
    }
    b.mark(0)
    const bit: XYZ = [sign * 0.098, 1.548, 1.182]
    b.beam(bit, [x * 0.837, 1.762, 1.071], 0.023, hide, S.Leather)
    b.beam([x * 0.837, 1.762, 1.071], [x, 1.847, 1.014], 0.023, hide, S.Leather)
    b.beam([x, 1.847, 1.014], [x * 0.94, 1.935, 0.97], 0.024, hide, S.Leather)
    b.beam([x * 0.94, 1.935, 0.97], [x * 0.666, 2.054, 0.934], 0.024, hide, S.Leather)
    b.beam([x * 0.666, 2.054, 0.934], [0, 2.058, 0.943], 0.021, hide, S.Leather)
    b.beam(bit, [x * 0.64, 1.617, 1.28], 0.024, hide, S.Leather)
    b.beam([x * 0.64, 1.617, 1.28], [0, 1.618, 1.305], 0.024, hide, S.Leather)
    b.beam([x, 1.847, 1.014], [x * 0.78, 1.841, 1.118], 0.022, raw, S.Leather)
    b.beam([x * 0.78, 1.841, 1.118], [0, 1.846, 1.166], 0.022, raw, S.Leather)
    if (near) {
      b.ball(x, 1.847, 1.017, 0.042, 0.057, 0.051, brass, S.Brass)
      b.grid(
        16,
        6,
        (u, v) => {
          const r = 0.033 + 0.006 * cos(tau * v)
          return [
            bit[0] + 0.006 * sin(tau * v),
            bit[1] + r * sin(tau * u),
            bit[2] + r * cos(tau * u),
          ]
        },
        brass,
        S.Brass,
      )
    }
    b.mark(5)
    b.grid(
      near ? 14 : 6,
      near ? 6 : 3,
      (u, v) => {
        const r = u * Math.PI
        return [
          sign * (0.098 + 0.171 * sin(r) - 0.011 * u + 0.005 * cos(v * tau)),
          1.548 + 0.29 * u - 0.17 * sin(r) + 0.006 * sin(v * tau),
          1.182 - 0.781 * u,
        ]
      },
      hide,
      S.Leather,
    )
    b.mark(7)
  }
}

export function courser(close: boolean) {
  const b = new Animal()
  if (close) {
    b.form(equine(back, crest, skull, fore, hind), 0, 0, 0, 1, 1, 1, bay, pelt)
    b.mark(8)
  }
  trunk(b, close)
  head(b, close)
  for (const sign of sides) for (const front of [true, false]) leg(b, close, front, sign)
  tack(b, close)
  return b.skin()
}
// A four beat walk, left hind, left fore, right hind, right fore.
// During stance the hoof moves 1.72 * .615 m back in horse space,
// cancelling the forward translation of the root. The rider shares the bob.
export const horseback = `
 vec3 seatMotion(float phase) {
   return vec3(.027*sin(phase-.37),-.022*cos(2.*phase+.38),.012*sin(phase*2.));
 }
`
export const stride = `
 attribute vec4 gait;
 attribute float joint;
 varying vec3 hue;
 ${horseback}
 vec3 stepHorse(vec3 p){
    float a=gait.w;
    vec3 root=seatMotion(a);
    float weight=smoothstep(.15,1.22,p.y);
    bool continuous=joint==8.;
    if((joint>0.&&joint<4.5)||(continuous&&p.y<1.171)){
      float front=continuous?step(0.,p.z):step(2.5,joint);
      float side=continuous?.5*step(p.x,0.):(mod(joint,2.)>.5?0.:.5);
      float presence=continuous?mix(1.,smoothstep(.16,.414,abs(p.z))*smoothstep(.002,.105,abs(p.x)),smoothstep(.662,.869,p.y)):1.;
      float cycle=fract(a/6.28318531-side-.25*front);
      float f=clamp((cycle-.615)/.385,0.,1.);
      float foot=cycle<.615?.5-cycle/.615:smoothstep(0.,1.,f)-.5;
      float lift=sin(f*3.14159265);
      float knee=1.-smoothstep(.054,.459,abs(p.y-.522));
      float ankle=1.-smoothstep(.12,.553,p.y);
      float span=1.-smoothstep(.18,1.138,p.y);
      p.z+=presence*(span*1.0578*foot+knee*lift*mix(-.103,.207,front)-.073*ankle*sin(f*6.283));
      p.y+=presence*(mix(.16,.141,front)*lift*span+.031*lift*knee);
    }
    if(joint==5.||joint==7.||continuous){
      float nod=sin(a*2.-.49);
      float power=smoothstep(.521,1.117,p.z)*smoothstep(.991,1.529,p.y);
      p.z+=.028*power*nod;
      p.x+=power*.022*sin(a-.56);
      p.y+=power*.058*nod;
    }
    if(joint==6.){
      float drop=1.-smoothstep(.35,1.47,p.y);
      float phase=a-.87*drop;
      p.x+=drop*(.166*sin(phase-.56)+.177*sin(.274*a-.734*drop));
      p.z-=drop*(.086+.097*sin(phase+.71)+.037*sin(6.39*p.y-2.*a));
      p.y+=drop*.043*abs(sin(phase-.56));
    }
    hue=gait.xyz;
    return p+root*weight;
 }
`

export function coat(p: Pen) {
  const m = coating(p),
    base = m.onBeforeCompile.bind(m)
  m.customProgramCacheKey = () => 'tang-courser'
  m.onBeforeCompile = (s, r) => {
    base(s, r)
    s.vertexShader =
      stride +
      s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed=stepHorse(position);')
    s.fragmentShader =
      'varying vec3 hue;\n' +
      s.fragmentShader.replace(
        'diffuseColor.rgb=tint;',
        `
    if(finishType==17.){
      vec2 hair=vec2(unit.z+unit.x*.82,unit.y+.17*sin(unit.z*4.));
      float grain=cloud(hair*vec2(126.,375.));
      float blotch=cloud(hair*6.9);
      float flank=smoothstep(.21,.59,unit.y);
      tint*=.694+.173*grain+.263*blotch;
      float saddleShade=.694+.306*smoothstep(.722,1.373,unit.y);
      tint*=mix(.54,saddleShade,smoothstep(.114,.843,unit.y));
      tint*=mix(.67,1.,smoothstep(1.473,1.644,unit.y)*smoothstep(.954,1.12,unit.z)+1.-smoothstep(.97,1.16,unit.z));
      float around=min(1.,abs(unit.z+.032)*1.97);
      tint*=1.-.289*(1.-around)*smoothstep(1.,1.33,unit.y);
      tint*=1.-.261*(1.-smoothstep(.19,.304,abs(unit.x)))*(1.-smoothstep(.887,1.11,unit.y));
      tint*=mix(vec3(.611),hue,flank);
      lift=.00058*grain;
      polish=.534;
    }
    if(finishType==20.){tint*=.899+.19*cloud(panel*147.);polish=.49;}
    diffuseColor.rgb=tint;
   `,
      )
  }
  return m
}
