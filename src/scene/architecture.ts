import type { Pen } from './pen'
import { tint } from './geometry'

const TAU = Math.PI * 2
export const sides = [-1, 1]
export function lamp(p: Pen, x: number, y: number, z: number, k = 1) {
  p.add('ball', x, y, z, 0.79 * k, 1.08 * k, 0.79 * k, '#df4023', 0, 'lantern')
  p.detail(2, () => {
    p.box(x, y + 0.55 * k, z, 0.4 * k, 0.17 * k, 0.4 * k, '#70411f')
    p.box(x, y - 0.54 * k, z, 0.29 * k, 0.12 * k, 0.29 * k, '#d1952f')
    p.post(x, y - 0.8 * k, z, 0.09 * k, 0.46 * k, '#9e361e')
  })
}
export function balustrade(
  p: Pen,
  x: number,
  y: number,
  z: number,
  length: number,
  angle = 0,
  color = p.palette.stone,
  height = 1.18,
) {
  p.at(x, y, z, angle, 1, () => {
    p.box(0, height * 0.8, 0, length, 0.17, 0.22, color)
    p.box(0, height * 0.27, 0, length, 0.12, 0.21, color)
    const n = Math.ceil(length / 2.3)
    for (let i = 0; i <= n; i++) {
      const u = length * (i / n - 0.5)
      p.box(u, height * 0.54, 0, 0.26, 1.09 * height, 0.26, color)
      p.detail(2, () => p.add('leaf', u, 1.1 * height, 0, 0.33, 0.4, 0.33, color))
    }
  })
}
export function steps(
  p: Pen,
  x: number,
  z: number,
  start: number,
  h: number,
  width: number,
  depth: number,
  angle = 0,
) {
  const c = p.palette.stone,
    n = Math.ceil(h / 0.31)
  p.at(x, start, z, angle, 1, () => {
    for (let i = 0; i < n; i++) {
      const y = (h * (n - i)) / n,
        d = depth / n
      p.box(0, y * 0.5, d * (i + 0.5), width, y, d + 0.006, tint(c, i % 2 ? 0.95 : 1))
    }
    for (const side of sides)
      p.line([side * width * 0.5, h + 0.17, 0], [side * width * 0.5, 0.17, depth], 0.44, c)
    const [X, , Z] = p.world(0, 0, depth / 2)
    p.ground.bridges.push({
      x: X,
      z: Z,
      angle: p.base.a,
      width: width * p.base.s,
      len: depth * p.base.s,
      high: (t) => p.base.y + h * (0.5 - t) * p.base.s,
    })
    const b = p.ground.bridges.at(-1)!,
      Y = p.base.y,
      S = p.base.s
    b.high = (t) => Y + h * (0.5 - t) * S
  })
}
export function plinth(p: Pen, w: number, d: number, h: number, layers = 1, fancy = true) {
  const c = p.palette.stone
  for (let j = 0; j < layers; j++) {
    const y = h / layers,
      a = w - j * 4,
      b = d - j * 4
    p.box(0, (j + 0.5) * y, 0, a, y, b, tint(c, 0.83))
    p.box(0, (j + 1) * y - 0.13, 0, a + 0.6, 0.28, b + 0.6, c, 0, 'stone')
    p.box(0, j * y + 0.21, 0, a + 0.3, 0.39, b + 0.3, tint(c, 0.78))
    if (fancy)
      p.detail(1, () => {
        for (const s of sides) {
          balustrade(p, s * (a / 4 + 2.2), (j + 1) * y, b / 2 - 0.1, a / 2 - 5.4)
          balustrade(p, s * (a / 2 - 0.32), (j + 1) * y, 0, b - 0.2, Math.PI / 2)
          balustrade(p, s * (a / 4 + 2.2), (j + 1) * y, -b / 2 + 0.1, a / 2 - 5.4)
        }
      })
  }
  steps(p, 0, d / 2 - (layers - 1) * 2, 0, h, 10, h * 1.27 + 2 * (layers - 1))
  p.block(0, 0, w, d)
  p.shadow(0, 0, w * 1.4, d * 1.65)
}
/** Curved roof skins with four hipped ridges, projecting corners and ornamental finials. */
export function roof(
  p: Pen,
  y: number,
  w: number,
  d: number,
  h: number,
  c: string,
  style: 'hip' | 'pyramid' | 'gable' = 'hip',
  rich = true,
) {
  const shape =
    style === 'pyramid' ? 'peak' : style === 'gable' ? 'gable' : rich ? 'roof' : 'lowroof'
  const f = style === 'pyramid' ? 0.01 : style === 'gable' ? 0.96 : 0.44
  const ridge = w * f * 0.5,
    trim = rich ? (p.city.theme === 'capital' ? '#ffbd41' : tint(c, 1.45)) : tint(c, 1.22)
  const r = Math.max(0.17, w * 0.012)
  p.add(shape, 0, y, 0, w, h, d, c, 0, 'tile')
  p.box(0, y + h * 1.025, 0, w * f + 0.54, r * 1.2, r * 1.29, trim)
  p.box(
    0,
    y - h * 0.059,
    0,
    w * 0.78,
    0.17 + h * 0.055,
    d * 0.77,
    rich ? p.palette.beam : p.palette.wood,
  )
  if (!rich) return
  for (const side of sides) {
    if (style !== 'pyramid') {
      const x = side * ridge
      p.line([x - side * r, y + h * 1.04, 0], [x + side * r * 1.45, y + h * 1.23, 0], r * 1.2, trim)
      p.line(
        [x + side * r * 1.5, y + h * 1.23, 0],
        [x - side * r * 0.6, y + h * 1.22, 0],
        r * 0.74,
        trim,
      )
    }
    for (const end of sides) {
      const edge = (v: number): [number, number, number] => [
        side * (w * 0.5 - (w * 0.5 - ridge) * v),
        y + h * (v * (0.57 + 0.43 * v) + 0.14 * (1 - 0.48 * v)),
        end * d * 0.5 * (1 - v),
      ]
      for (let j = 0; j < 5; j++) p.line(edge(j / 5), edge((j + 1) / 5), r * 0.63, trim)
      const e = edge(0)
      p.line(e, [e[0] + side * r, e[1] + r * 0.75, e[2] + end * r], r * 0.66, trim)
      p.detail(1, () => {
        for (let i = 1; i <= 5; i++) {
          const [x, Y, z] = edge(i * 0.042)
          p.add('leaf', x, Y + r * 0.4, z, r * 0.57, r * 0.83, r * 0.56, trim)
        }
      })
    }
  }
  p.detail(2, () => {
    const n = Math.floor(w / 0.53)
    for (let j = 0; j < n; j++) {
      const u = (j + 0.5) / n - 0.5,
        x = u * w,
        H = y + h * (0.14 * (2 * u) ** 4 - 0.053)
      for (const side of sides)
        p.line([x, H, side * d * 0.498], [x * 0.92, y - h * 0.17, side * d * 0.34], 0.13, '#8d4028')
    }
  })
}
export function hall(
  p: Pen,
  w: number,
  d: number,
  height: number,
  bays = 7,
  layers = 1,
  c = p.palette.roof,
  open = false,
) {
  const pal = p.palette,
    step = w / bays,
    post = Math.min(0.92, step * 0.126),
    rise = Math.min(d * 0.34, w * 0.216)
  const core = d * 0.68
  if (!open) {
    p.box(0, height * 0.44, 0, w * 0.9, height * 0.88, core, pal.red)
    p.block(0, 0, w * 0.9, core)
  }
  p.box(0, height * 0.9, 0, w * 1.06, height * 0.21, d * 1.07, pal.beam)
  p.box(0, height * 0.787, 0, w * 1.034, 0.21, d * 1.03, pal.gold)
  p.box(0, height * 0.99, 0, w * 1.118, 0.35, d * 1.13, pal.red)
  for (const side of sides) {
    for (let j = 0; j <= bays; j++) {
      const x = -w / 2 + j * step,
        z = side * d * 0.49
      p.post(x, height * 0.433, z, post, height * 0.866, pal.red)
      p.box(x, height * 0.828, z, post * 2, 0.64, post * 1.95, pal.gold)
      p.detail(1, () => {
        p.post(x, 0.24, z, post * 1.6, 0.48, pal.stone)
        p.post(x, 0.55, z, post * 1.36, 0.24, pal.wood)
        p.box(x, height * 0.9, z, post * 3, 0.5, post * 3, pal.beam)
        p.box(x, height * 0.947, z, post * 1.53, 0.44, post * 4.2, pal.red)
        p.box(x, height * 0.98, z, post * 4, 0.36, post * 2.5, pal.gold)
      })
      if (j === bays || open) continue
      const u = x + step / 2
      p.box(u, height * 0.4, side * (core * 0.5 + 0.05), step * 0.87, height * 0.75, 0.2, '#502a20')
      p.box(
        u,
        height * 0.485,
        side * (core * 0.5 + 0.2),
        step * 0.76,
        height * 0.43,
        0.16,
        '#9f7250',
        0,
        'window',
      )
      p.detail(1, () => {
        p.box(
          u,
          height * 0.872,
          z + side * post * 0.128,
          step * 0.83,
          height * 0.068,
          post * 1.3,
          '#245459',
        )
        p.box(u, height * 0.87, z + side * post * 0.77, 0.42, 0.42, 0.16, pal.gold)
        for (let k = -2; k <= 2; k++)
          p.box(
            u + step * 0.17 * k,
            height * 0.486,
            side * (core * 0.5 + 0.296),
            0.095,
            height * 0.46,
            0.09,
            pal.wood,
          )
        for (let k = 0; k < 4; k++)
          p.box(
            u,
            height * (0.29 + k * 0.136),
            side * (core * 0.5 + 0.306),
            step * 0.76,
            0.093,
            0.08,
            pal.wood,
          )
      })
    }
    for (let j = 1; j < 4; j++)
      p.post((side * w) / 2, height * 0.415, (j - 2) * d * 0.25, post, height * 0.83, pal.red)
    for (const s of sides) lamp(p, s * w * 0.421, height * 0.62, side * d * 0.52, 0.98)
  }
  p.box(0, height * 0.768, d * 0.54, step * 0.75, height * 0.187, 0.3, pal.gold)
  p.box(0, height * 0.768, d * 0.54 + 0.17, step * 0.7, height * 0.15, 0.12, '#21424a')
  for (let j = 0; j < 3; j++)
    p.box((j - 1) * step * 0.17, height * 0.77, d * 0.54 + 0.26, 0.23, 0.53, 0.095, pal.gold)
  if (layers > 1) {
    roof(p, height * 1.06, w * 1.28, d * 1.38, rise * 0.79, c)
    p.box(0, height * 1.21, 0, w * 0.86, height * 0.62, d * 0.83, pal.red)
    p.box(0, height * 1.48, 0, w * 0.92, height * 0.16, d * 0.89, pal.beam)
    p.box(0, height * 1.42, 0, w * 0.91, 0.19, d * 0.88, pal.gold)
    p.detail(1, () => {
      for (const side of sides)
        for (let j = 0; j <= bays; j++)
          p.box(
            (j / bays - 0.5) * w * 0.87,
            height * 1.446,
            side * d * 0.45,
            0.64,
            height * 0.21,
            1.5,
            pal.gold,
          )
    })
    roof(p, height * 1.57, w * 1.09, d * 1.17, rise * 1.14, c)
  } else roof(p, height * 1.055, w * 1.28, d * 1.36, rise, c)
}
export function pavilion(p: Pen, w = 11) {
  const r = p.palette
  for (const x of sides)
    for (const z of sides) p.post(x * w * 0.32, 2.4, z * w * 0.32, 0.39, 4.8, r.red)
  p.box(0, 4.6, 0, w * 0.72, 0.61, w * 0.72, r.beam)
  roof(p, 5, w, w, w * 0.29, r.roof, 'pyramid')
  p.add('ball', 0, 5 + w * 0.31, 0, 0.7, 0.93, 0.7, r.gold)
  p.box(0, 0.2, 0, w * 0.91, 0.44, w * 0.91, r.stone)
}
export function corridor(p: Pen, x: number, y: number, z: number, w: number, yaw = 0) {
  p.at(x, y, z, yaw, 1, () => {
    const n = Math.ceil(w / 18)
    for (let j = 0; j < n; j++) {
      p.at(((j - (n - 1) / 2) * w) / n, 0, 0, 0, 1, () => {
        roof(p, 4.6, w / n + 0.1, 6, 1.65, p.palette.roof, 'gable', false)
        for (const s of sides)
          for (let i = 0; i < 4; i++)
            p.post(((i - 1.5) * w) / (4 * n), 2.25, s * 1.88, 0.37, 4.5, p.palette.red)
        p.box(0, 4.1, 0, w / n, 0.5, 4.2, p.palette.beam)
        p.box(0, 0.15, 0, w / n, 0.33, 4.4, p.palette.stone)
      })
    }
  })
}
