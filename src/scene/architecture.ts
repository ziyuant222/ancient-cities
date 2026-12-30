import { ridgePair } from './tang/ceramic'
import { courtFacade } from './tang/monument'
import { cityTile, roofFinish } from './craft'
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
      p.box(0, y * 0.5, d * (i + 0.5), width, y, d + 0.006, tint(c, i % 2 ? 0.95 : 1), 0, 'rock')
    }
    for (const side of sides)
      p.line([side * width * 0.5, h + 0.17, 0], [side * width * 0.5, 0.17, depth], 0.44, c)
    const [X, , Z] = p.world(0, 0, depth / 2)
    const Y = p.base.y,
      S = p.base.s
    p.ground.bridges.push({
      x: X,
      z: Z,
      angle: p.base.a,
      width: width * p.base.s,
      len: depth * p.base.s,
      high: (t) => Y + h * (0.5 - t) * S,
    })
  })
}
export function plinth(p: Pen, w: number, d: number, h: number, layers = 1, fancy = true) {
  const c = p.palette.stone
  for (let j = 0; j < layers; j++) {
    const y = h / layers,
      a = w - j * 4,
      b = d - j * 4
    const marble = p.city.id === 'beijing' && p.site === 'taihemen'
    p.box(
      0,
      (j + 0.5) * y,
      0,
      a,
      y,
      b,
      marble ? tint(c, 0.79) : '#8a7b69',
      0,
      marble ? 'ashlar' : 'brick',
    )
    p.box(0, (j + 1) * y - 0.13, 0, a + 0.6, 0.28, b + 0.6, c, 0, 'stone')
    p.box(0, j * y + 0.21, 0, a + 0.3, 0.39, b + 0.3, tint(c, 0.78))
    p.terrace(a, b, (j + 1) * y)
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
  style: 'hip' | 'pyramid' | 'gable' | 'halfHip' = 'hip',
  rich = true,
) {
  if (c === p.palette.roof) c = cityTile(p.city, p.site)
  const shape =
    style === 'halfHip'
      ? 'halfHip'
      : style === 'pyramid'
        ? 'peak'
        : style === 'gable'
          ? 'gable'
          : rich
            ? 'roof'
            : 'lowroof'
  const f =
    style === 'halfHip' ? 0.76 : style === 'pyramid' ? 0.01 : style === 'gable' ? 0.96 : 0.44
  const ridge = w * f * 0.5,
    trim = ['rim', 'darkRim'].includes(roofFinish(p.city, p.site, c))
      ? '#325643'
      : tint(c, rich ? 1.22 : 1.08)
  const r = Math.max(0.17, w * 0.012)
  p.add(shape, 0, y, 0, w, h, d, c, 0, 'tile')
  if (p.site && rich && style === 'hip')
    p.detail(1, () => {
      p.add(
        w > 41 ? 'largeRibs' : w > 22 ? 'ribs' : 'smallRibs',
        0,
        y,
        0,
        w,
        h,
        d,
        tint(c, 0.97),
        0,
        'roll',
      )
    })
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
  const curled = p.city.id === 'changan' && p.site && style === 'hip' && w >= 14.3
  if (curled) ridgePair(p, ridge, y + h * 1.024, w, trim)
  for (const side of sides) {
    if (!curled && style !== 'pyramid') {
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
        side * (w * 0.5 - (w * 0.5 - ridge) * (style === 'halfHip' ? Math.min(1, v / 0.4) : v)),
        y + h * (v * (0.57 + 0.43 * v) + 0.14 * (1 - 0.48 * v)),
        end * d * 0.5 * (1 - v),
      ]
      for (let j = 0; j < 5; j++) p.line(edge(j / 5), edge((j + 1) / 5), r * 0.63, trim)
      if (style === 'halfHip') {
        const [X, Y, Z] = edge(0.4)
        // Upright gable above the four lower hips, framed with bargeboards.
        const x = X + side * 0.035
        const paint = p.city.id === 'beijing' && p.site === 'zhonglou' ? '#5b5553' : p.palette.red
        const n = 11
        for (let j = 0; j < n; j++) {
          const t = (j + 0.5) / n
          const g = edge(0.4 + 0.6 * t)
          p.box(
            x,
            (Y + g[1]) * 0.5 - 0.07,
            g[2],
            0.107,
            g[1] - Y + 0.157,
            Math.abs(Z) / n + 0.016,
            paint,
          )
        }
        p.line([x, Y - 0.021, Z], [x, Y - 0.021, 0], 0.28, p.palette.wood)
        p.line(
          [x + side * 0.078, Y, 0],
          [x + side * 0.078, y + 1.077 * h, 0],
          0.191,
          p.palette.wood,
        )
      }
      const e = edge(0)
      p.line(e, [e[0] + side * r, e[1] + r * 0.75, e[2] + end * r], r * 0.66, trim)
      p.detail(1, () => {
        if (p.city.id !== 'beijing' || p.site !== 'taihe') return
        for (let i = 1; i <= 10; i++) {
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
    post =
      p.city.id === 'changan' && p.site === 'hanyuan' && w > 40
        ? 0.7
        : Math.min(0.92, step * 0.126),
    rise = Math.min(d * 0.34, w * 0.216)
  const core = d * 0.68
  const highQing = p.city.id === 'beijing' && p.site === 'taihe' && w > 40
  const tang = p.city.theme === 'tang'
  const cap =
    (p.city.id === 'beijing' &&
      ['taihemen', 'tianan', 'zhengyang', 'yongding', 'gulou'].includes(p.site)) ||
    (p.city.id === 'linan' && p.site === 'deshou') ||
    (p.city.id === 'bianjing' && p.site === 'xuande' && w < 14)
      ? 'halfHip'
      : 'hip'
  const mainTang = p.city.id === 'changan' && ['hanyuan', 'taiji'].includes(p.site) && w > 40
  if (mainTang) courtFacade(p, w, d, height, bays)
  if (!open) {
    p.box(0, height * 0.44, 0, w * 0.9, height * 0.88, core, tang ? '#d7c6a9' : pal.red, 0, 'clay')
    p.block(0, 0, w * 0.9, core)
    if (mainTang) {
      // Plastered infill on the rear and gable walls, edged in red near the floor.
      p.box(0, 0.69, 0, w * 0.901, 0.31, core + 0.04, pal.red)
      p.box(0, 0.18, 0, w * 0.905, 0.36, core + 0.21, pal.stone)
    }
  }
  p.box(0, height * 0.9, 0, w * 1.06, height * 0.21, d * 1.07, pal.beam)
  p.box(0, height * 0.787, 0, w * 1.034, 0.21, d * 1.03, highQing ? pal.beam : pal.red)
  if (highQing || mainTang)
    p.detail(1, () => {
      // Exposed rafter tails, cross beams and a supported soffit below the eaves.
      for (const side of sides) {
        p.box(0, height * 0.773, side * d * 0.489, w * 1.018, 0.26, 0.65, pal.red)
        p.box(
          0,
          height * 0.763,
          side * d * 0.498,
          w * 1.014,
          0.068,
          0.38,
          highQing ? pal.gold : '#8e3823',
        )
        for (let j = 0; j <= bays; j++) {
          const x = (j / bays - 0.5) * w
          p.box(x, height * 0.776, side * d * 0.398, 0.39, 0.31, d * 0.216, pal.red)
          p.box(x, height * 0.757, side * d * 0.416, 0.213, 0.147, d * 0.169, pal.beam)
        }
        for (let j = 0; j < bays * 6; j++) {
          const x = ((j + 0.5) / (bays * 6) - 0.5) * w
          p.box(x, height * 0.771, side * d * 0.413, 0.13, 0.24, d * 0.189, pal.red)
        }
      }
    })
  p.box(0, height * 0.99, 0, w * 1.118, 0.35, d * 1.13, pal.red)
  for (const side of sides) {
    for (let j = 0; j <= bays; j++) {
      const x = -w / 2 + j * step,
        z = side * d * 0.49
      p.post(x, height * 0.433, z, post, height * 0.866, pal.red)
      p.box(x, height * 0.828, z, post * 2, 0.64, post * 1.95, tang ? pal.red : pal.gold)
      p.detail(1, () => {
        if (!mainTang) {
          p.post(x, 0.24, z, post * 1.6, 0.48, pal.stone)
          p.post(x, 0.55, z, post * 1.36, 0.24, pal.wood)
        }
        p.box(x, height * 0.9, z, post * 3, 0.5, post * 3, pal.beam)
        if (highQing) {
          p.box(x, height * 0.82, side * d * 0.532, post * 1.43, 0.46, 0.4, pal.beam)
          p.post(x, height * 0.716, z, post * 1.12, 0.088, pal.gold)
          // Secondary bracket clusters are set farther out than the beam face.
          if (j !== bays)
            for (const t of [0.25, 0.5, 0.75]) {
              const X = x + step * t
              p.box(X, height * 0.928, side * d * 0.545, 0.37, 0.31, 0.74, pal.beam)
              p.box(X, height * 0.947, side * d * 0.558, 0.69, 0.126, 0.31, pal.gold)
              p.box(X, height * 0.967, side * d * 0.562, 0.213, 0.153, 0.537, pal.red)
            }
        }
        p.box(x, height * 0.947, z, post * 1.53, 0.44, post * 4.2, pal.red)
        p.box(x, height * 0.98, z, post * 4, 0.36, post * 2.5, tang ? pal.beam : pal.gold)
      })
      if (p.site)
        p.detail(1, () => {
          const factor = tang ? 1.21 : 0.93
          for (let r = 0; r < 3; r++) {
            const depth = post * (1 + r * 0.56) * factor
            const line = height * (0.814 + r * 0.052)
            const length = post * (1.91 + r * 0.63) * factor
            p.box(x, line, z + side * depth, length, height * 0.038, post * 0.54, pal.beam)
            for (const k of sides) {
              p.box(
                x + k * length * 0.38,
                line + height * 0.031,
                z + side * depth,
                post * 0.42,
                height * 0.04,
                post * 0.57,
                tang ? pal.red : pal.gold,
              )
            }
            p.add(
              'cube',
              x,
              line,
              z + side * depth * 0.77,
              post * 0.43,
              height * 0.041,
              depth * 1.04,
              tang ? pal.red : pal.beam,
              0,
              'lacquer',
              -0.17 * side,
            )
          }
        })
      if (j === bays || open || mainTang) continue
      const u = x + step / 2
      if (highQing) {
        const face = side * (core * 0.5 + 0.174)
        p.box(u, height * 0.38, face, step * 0.985, height * 0.76, 0.31, '#732417', 0, 'lacquer')
        for (let k = 0; k < 6; k++) {
          const span = step / 6,
            x0 = x + span * (k + 0.5)
          p.box(
            x0,
            height * 0.474,
            face + side * 0.174,
            span * 0.83,
            height * 0.39,
            0.096,
            '#ac8561',
            0,
            'lattice',
          )
          p.detail(2, () => {
            p.box(
              x0,
              height * 0.396,
              face + side * 0.207,
              span * 0.086,
              height * 0.755,
              0.098,
              pal.red,
            )
            p.box(
              x0,
              height * 0.158,
              face + side * 0.197,
              span * 0.742,
              height * 0.133,
              0.06,
              '#561c12',
              0,
              'lacquer',
            )
            p.box(
              x0,
              height * 0.157,
              face + side * 0.232,
              span * 0.614,
              height * 0.118,
              0.067,
              '#942b11',
              0,
              'lacquer',
            )
            for (const h of [0.071, 0.244, 0.681]) {
              p.box(x0, height * h, face + side * 0.236, span * 0.907, 0.081, 0.086, pal.gold)
              p.add(
                'ball',
                x0 + span * 0.343,
                height * h,
                face + side * 0.302,
                0.095,
                0.095,
                0.134,
                '#d6a448',
                0,
                'bronze',
              )
            }
          })
        }
        p.box(
          u,
          height * 0.874,
          side * (d * 0.535 + 0.044),
          step * 0.892,
          step * 0.126,
          0.125,
          '#fff4d9',
          0,
          'hexi',
        )
        p.box(u, height * 0.831, side * (d * 0.535 + 0.04), step * 0.86, 0.052, 0.13, pal.gold)
        continue
      }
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
          side * (d * 0.535 + 0.044),
          step * 0.892,
          height * 0.068,
          0.125,
          pal.beam,
          0,
          'lacquer',
        )
        if (!tang) p.box(u, height * 0.87, side * (d * 0.535 + 0.133), 0.26, 0.26, 0.09, pal.gold)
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
    if (!tang && !highQing && !(p.city.id === 'bianjing' && p.site === 'xuande'))
      for (const s of sides) lamp(p, s * w * 0.421, height * 0.62, side * d * 0.52, 0.98)
  }
  if (layers > 1) {
    roof(p, height * 1.06, w * 1.28, d * 1.38, rise * 0.79, c)
    p.box(0, height * 1.21, 0, w * 0.86, height * 0.62, d * 0.83, pal.red)
    p.box(0, height * 1.48, 0, w * 0.92, height * 0.16, d * 0.89, pal.beam)
    p.box(0, height * 1.42, 0, w * 0.91, 0.19, d * 0.88, tang ? pal.red : pal.gold)
    p.detail(1, () => {
      for (const side of sides)
        for (let j = 0; j <= bays; j++) {
          const x = (j / bays - 0.5) * w * 0.87
          if (tang) {
            const z = side * d * 0.45
            p.post(x, height * 1.377, z, post * 0.826, height * 0.247, pal.red)
            for (let k = 0; k < 3; k++) {
              const depth = post * (0.66 + 0.47 * k)
              const y = height * (1.409 + 0.048 * k)
              const span = post * (1.51 + 0.743 * k)
              p.box(x, y, z + side * depth, span, height * 0.037, post * 0.55, pal.beam)
              p.box(
                x,
                y,
                z + side * depth * 0.65,
                post * 0.4,
                height * 0.053,
                depth * 1.31,
                pal.red,
              )
              for (const dir of sides)
                p.box(
                  x + dir * span * 0.398,
                  y + 0.031 * height,
                  z + side * depth,
                  post * 0.39,
                  height * 0.039,
                  post * 0.56,
                  pal.red,
                )
            }
          } else p.box(x, height * 1.446, side * d * 0.45, 0.64, height * 0.21, 1.5, pal.gold)
        }
    })
    roof(p, height * 1.57, w * 1.09, d * 1.17, rise * 1.14, c, cap)
  } else roof(p, height * 1.055, w * 1.28, d * 1.36, rise * (mainTang ? 1.26 : 1), c, cap)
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
