import type { Pen } from './pen'
import { sides } from './architecture'
import { tint } from './geometry'

const dyes = ['#d1af77', '#b18f69', '#bf9e6c', '#755345', '#a2844c', '#b4b39d', '#67533e']
const colors = ['#c58d32', '#832b1d', '#997739', '#748f47', '#dba44a', '#b54926', '#4e7136']
const wood = '#68402a'

// Narrow wooden poles hold up strips of woven cloth. A parabolic sag gives each
// span its own shape in side light, including the undersides seen from the street.
export function cloth(
  p: Pen,
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  color: string,
  lean = 0.21,
) {
  p.at(x, y, z, 0, 1, () => {
    const drop = (q: number) => -lean * q * d - 0.1 * d * 4 * q * (1 - q)
    for (let i = 0; i < 4; i++) {
      const a = i / 4,
        b = a + 0.25
      const A = drop(a),
        B = drop(b)
      p.add(
        'cube',
        0,
        (A + B) * 0.5,
        (a + 0.125) * d,
        w,
        0.043,
        Math.hypot(d * 0.25, B - A) + 0.018,
        color,
        0,
        'linen',
        -Math.atan2(B - A, d * 0.25),
      )
    }
    const n = Math.ceil(w / 1.3)
    for (let j = 0; j < n; j++) {
      const h = 0.16 + 0.085 * Math.sin(j * 73.47)
      p.add(
        'cube',
        ((j + 0.5) / n - 0.5) * w,
        drop(1) - h * 0.5,
        d,
        w / n - 0.011,
        h,
        0.042,
        tint(color, 0.91),
        0,
        'linen',
        -0.14,
      )
    }
    p.box(0, drop(1) - 0.06, d - 0.07, w + 0.18, 0.094, 0.099, wood, 0, 'timber')
    for (const a of sides) {
      p.line(
        [w * 0.463 * a, -0.055, 0],
        [w * 0.463 * a, drop(1) - 0.11, d - 0.06],
        0.074,
        p.palette.wood,
        'pole',
      )
    }
  })
}
function jar(p: Pen, x: number, y: number, z: number, h: number, c: string) {
  p.add('ball', x, y + h * 0.375, z, h * 0.782, h * 0.858, h * 0.782, c, 0, 'pottery')
  p.add('pole', x, y + h * 0.79, z, h * 0.323, h * 0.27, h * 0.323, c, 0, 'pottery')
  p.add('pole', x, y + h * 0.96, z, h * 0.422, h * 0.109, h * 0.422, tint(c, 1.18), 0, 'pottery')
  p.add('pole', x, y + h * 1.021, z, h * 0.298, h * 0.028, h * 0.298, '#1c1a18', 0, 'pottery')
}
function basket(p: Pen, x: number, y: number, z: number, c: string) {
  p.add('basket', x, y + 0.124, z, 0.664, 0.248, 0.664, '#bc8b48', 0, 'reed')
  p.add('round', x, y + 0.254, z, 0.717, 0.039, 0.717, '#8b5a32', 0, 'reed')
  p.add('round', x, y + 0.269, z, 0.613, 0.012, 0.613, '#5a3e23', 0, 'reed')
  for (let i = 0; i < 16; i++) {
    const r = 0.248 * Math.sqrt(i / 16)
    const q = p.rand(0.111, 0.158)
    p.add(
      'leaf',
      x + r * Math.sin(i * 2.4),
      y + 0.433 - r * 0.55,
      z + r * Math.cos(i * 2.4),
      q,
      q * 0.94,
      q,
      tint(c, p.rand(0.72, 1.12)),
    )
  }
}

export function stock(p: Pen, kind: number) {
  if (kind === 0) {
    for (let i = -1; i <= 1; i++) basket(p, 0.765 * i, 0.96, 0.03, p.pick(colors))
  } else if (kind === 1) {
    for (let i = -2; i <= 2; i++)
      jar(
        p,
        0.42 * i,
        0.96,
        p.rand(-0.135, 0.119),
        p.rand(0.35, 0.66),
        p.pick(['#60533e', '#516656', '#6c2f19', '#bd9f6e']),
      )
  } else {
    for (let j = 0; j < 3; j++)
      for (let i = 0; i < 5 - j; i++) {
        const x = (i - 2 + j * 0.5) * 0.38
        const y = 1.109 + j * 0.31
        p.add(
          'pole',
          x,
          y,
          0,
          0.356,
          0.834,
          0.356,
          p.pick(['#b3b190', '#c6995e', '#4b726d', '#a85c36', '#84412c']),
          0,
          'linen',
          Math.PI * 0.5,
        )
        p.add('pole', x, y, 0.42, 0.119, 0.034, 0.119, '#624634', 0, 'timber', Math.PI * 0.5)
      }
  }
}
function stand(p: Pen, kind: number) {
  const c = p.palette.wood
  p.box(0, 0.877, 0, 2.68, 0.155, 1.06, '#965d36', 0, 'plank')
  for (const a of sides) {
    for (const b of sides) p.box(1.158 * a, 0.458, 0.377 * b, 0.123, 0.903, 0.137, c)
    p.box(0, 0.632, a * 0.394, 2.44, 0.173, 0.085, c)
    p.line([a * 0.864, 0.34, 0.385], [a * 1.186, 0.782, 0.385], 0.105, c)
  }
  p.detail(2, () => stock(p, kind))
}

export function pennant(p: Pen, x: number, y: number, z: number, kind: number, scale = 1) {
  p.at(x, y, z, 0, scale, () => {
    p.box(0.52, 0, 0, 0.064, 0.076, 1.47, p.palette.wood, Math.PI / 2)
    p.box(
      0.64,
      -0.764,
      0,
      0.94,
      1.346,
      0.04,
      '#ece0b4',
      0,
      kind === 0 ? 'tea' : kind === 1 ? 'wine' : 'silkSign',
    )
    for (let j = 0; j < 5; j++)
      p.add(
        'cube',
        0.28 + j * 0.18,
        -1.568,
        0,
        0.141,
        0.289,
        0.028,
        kind === 0 ? '#30534e' : '#923a21',
        0,
        'linen',
        0.1,
        -0.09,
      )
  })
}

export function bridgeMarket(p: Pen, len: number, height: (t: number) => number) {
  const wood = p.palette.wood
  p.random(440512, () => {
    for (const a of sides) {
      for (let i = 0; i < 7; i++) {
        const z = -18 + i * 5.88 + 1.65 * a
        const floor = height(z / len) + 0.28
        const kind = (i + (a === 1 ? 1 : 2)) % 3
        const x = a * 4.942
        p.at(x, floor, z, -a * Math.PI * 0.5, 0.886, () => {
          // Each small counter rests on timbers of unequal length to follow the arch.
          p.block(0, 0, 2.76, 1.07)
          p.box(0, 0.31, 0, 2.27, 0.39, 0.86, '#966745', 0, 'plank')
          for (const end of sides) {
            const h = height((z + a * end * 1.02) / len) + 0.28
            p.box(1.15 * end, 0.2 + (h - floor) * 0.5, 0, 0.18, 0.82 + floor - h, 0.87, wood)
          }
          stand(p, kind)
          if (i % 3 === 1) {
            // Open counters keep the crown of the bridge visible from the river.
            return
          }
          for (const end of sides) {
            const base = (height((z + a * end * 1.4) / len) + 0.28 - floor) / 0.886
            p.post(1.63 * end, (3.48 + base) * 0.5, -0.7, 0.105, 3.48 - base, wood)
            p.line([1.63 * end, 1.95, -0.7], [1.63 * end, 2.77, 0.97], 0.08, wood)
          }
          cloth(p, 0, 3.47, -0.7, 3.69, 1.959, p.pick(dyes), 0.368)
          if (i === 3 || i === 5)
            p.at(1.64, 3.24, 0.286, Math.PI / 2, 1, () => pennant(p, 0, 0, 0, kind, 0.677))
        })
      }
    }
    for (const s of sides) {
      for (const a of sides) {
        for (let j = 0; j < 2; j++) {
          const z = s * (33.4 + j * 5.67)
          const x = a * (j === 0 ? 6.72 : 7.4)
          const [X, , Z] = p.world(x, 0, z)
          if (
            p.ground.onRoute(X, Z, 1.56) ||
            p.ground.wet(X, Z, 2.2) ||
            p.ground.height(X, Z) === null
          )
            continue
          p.at(x, 0, z, (-a * Math.PI) / 2, 1.02, () => {
            p.block(0, 0, 2.8, 1.1)
            p.shadow(0, 0.16, 6.61, 4.2, 0.135)
            stand(p, Math.floor(p.rand(0, 3)))
            for (const dir of sides) p.post(dir * 1.76, 1.98, -0.86, 0.114, 4, wood)
            cloth(p, 0, 3.84, -0.86, 4.13, 2.23, p.pick(dyes), 0.34)
            p.at(a * 1.74, 4.16, -0.84, (-a * Math.PI) / 2, 0.84, () => pennant(p, 0, 0, 0, j))
            for (const dir of sides) jar(p, dir * 1.7, 0.041, 0.24, p.rand(0.6, 0.9), '#634635')
          })
        }
      }
    }
  })
}

// Two interleaving polygons of round beams and cross-pieces suggest the reciprocal
// timber arch. The drawing is not a structural or joinery specification.
export function timberArch(p: Pen, len: number, height: (v: number) => number) {
  const stations = [
    [-0.45, -0.207, 0.207, 0.45],
    [-0.463, -0.324, 0, 0.324, 0.463],
  ]
  const wood = p.palette.wood
  for (let j = 0; j < 19; j++) {
    const u = stations[j % 2]
    const x = (j - 9) * 0.627
    for (let i = 1; i < u.length; i++) {
      const A = u[i - 1],
        B = u[i]
      const Y = height(A) - 0.77 - (j % 2) * 0.234
      const H = height(B) - 0.77 - (j % 2) * 0.234
      p.line([x, Y, A * len], [x, H, B * len], 0.53, wood, 'pole')
      if (j < 2) {
        p.add(
          'pole',
          0,
          Y + 0.235,
          A * len,
          0.46,
          12.87,
          0.46,
          '#734430',
          0,
          'timber',
          0,
          Math.PI * 0.5,
        )
      }
    }
  }
  for (let i = -11; i <= 11; i++) {
    const a = i / 25,
      z = a * len,
      y = height(a)
    p.add('pole', 0, y - 0.468, z, 0.29, 12.52, 0.29, '#875232', 0, 'timber', 0, Math.PI / 2)
    for (const s of sides) {
      p.add(
        'pole',
        s * 6.27,
        y - 0.468,
        z,
        0.241,
        0.063,
        0.241,
        '#b48c60',
        0,
        'timber',
        0,
        Math.PI / 2,
      )
      if (i % 2 === 0) {
        p.line([s * 4.47, y - 1.2, z], [s * 5.97, y - 0.417, z], 0.234, wood, 'pole')
        for (let j = 0; j < 3; j++)
          p.add(
            'pole',
            s * 5.81,
            y + 0.51 + 0.063 * j,
            z,
            0.315,
            0.053,
            0.315,
            '#b68c53',
            0,
            'reed',
          )
      }
    }
  }
}
