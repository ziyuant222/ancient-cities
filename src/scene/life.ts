import type { Pen } from './pen'
import { lamp, roof, sides } from './architecture'
import { tint } from './geometry'
export function tree(
  p: Pen,
  x: number,
  z: number,
  h = 8,
  form: 'pine' | 'willow' | 'round' | 'flower' = 'round',
  y = 0,
) {
  const [X, , Z] = p.world(x, 0, z)
  if (p.ground.inApproach(X, Z, Math.max(0, h * 0.46 - 4))) return
  const c =
    form === 'flower'
      ? p.pick(['#f5ccbc', '#e6a69c', '#edb4a7'])
      : form === 'pine'
        ? p.pick(['#31543f', '#446546', '#506b41'])
        : form === 'willow'
          ? p.pick(['#849d47', '#84ad5c', '#9aae57'])
          : p.pick(p.palette.trees)
  p.stats.trees++
  p.block(x, z, h * 0.067, h * 0.067)
  p.add('trunk', x, y + h * 0.29, z, h * 0.068, h * 0.6, h * 0.068, '#67462e')
  p.shadow(x, z, h * 1.11, h * 0.92, y + 0.138)
  if (form === 'pine') {
    for (let i = 0; i < 3; i++) {
      const w = h * (0.48 - 0.074 * i)
      p.add('spire', x, y + h * (0.48 + 0.19 * i), z, w, h * 0.47, w, tint(c, 0.8 + i * 0.12))
    }
  } else {
    const w = h * p.rand(0.59, 0.86)
    p.add('crown', x, y + h * 0.69, z, w * 0.98, h * 0.57, w * 0.92, c, p.rand(0, 6))
    p.detail(1, () => {
      for (let j = 0; j < 4; j++) {
        const a = j * 1.57 + p.rand(-0.3, 0.3),
          X = x + Math.sin(a) * w * 0.33,
          Z = z + Math.cos(a) * w * 0.33
        const H = y + h * (0.58 + p.rand(-0.04, 0.15))
        p.add('leaf', X, H, Z, w * 0.63, h * 0.415, w * 0.6, tint(c, p.rand(0.79, 1.15)), a)
        if (j < 2) p.line([x, y + h * 0.23, z], [X, H, Z], h * 0.033, '#67452d', 'trunk')
        if (form === 'willow')
          p.add(
            'leaf',
            x + Math.sin(a) * w * 0.49,
            H - h * 0.098,
            z + Math.cos(a) * w * 0.49,
            w * 0.23,
            h * 0.49,
            w * 0.238,
            c,
          )
      }
      p.add(
        'leaf',
        x + 0.061 * h,
        y + h * 0.887,
        z - 0.19 * w,
        w * 0.57,
        h * 0.356,
        w * 0.58,
        tint(c, 1.2),
      )
    })
  }
}
export function shop(
  p: Pen,
  x: number,
  z: number,
  w: number,
  d: number,
  a = 0,
  bazaar = false,
  floors = 1,
) {
  const pal = p.palette,
    roofColor = p.pick(pal.tiles),
    H = p.rand(3.6, 4.5),
    h = H * floors,
    roofH = p.rand(0.28, 0.45) * d
  const wall = tint(pal.plaster, p.rand(0.71, 1.09)),
    wood = p.pick([pal.wood, '#73442b', '#794128', '#69432c']),
    canopy = p.pick(pal.cloth)
  p.stats.houses++
  p.at(x, 0, z, a, 1, () => {
    p.box(0, h / 2, 0, w, h, d, wall)
    p.shadow(0, 0, w * 1.84, d * 1.8)
    p.block(0, 0, w, d)
    p.add(bazaar ? 'gable' : 'lowroof', 0, h, 0, w + 1.5, roofH, d + 1.85, roofColor, 0, 'tile')
    p.box(0, h + roofH * 1.018, 0, w * (bazaar ? 1 : 0.47), 0.26, 0.26, tint(roofColor, 1.28))
    p.detail(1, () => {
      for (const s of sides) {
        p.box(0, h - 0.42, s * d * 0.5, w + 0.22, 0.55, 0.24, wood)
        p.box(0, 0.43, s * d * 0.5, w + 0.22, 0.71, 0.24, '#877764')
        p.box(0, h * 0.5, s * d * 0.509, w * 0.27, h * 0.93, 0.23, wood)
        if (floors > 1) p.box(0, H, s * d * 0.51, w + 0.33, 0.38, 0.62, wood)
        for (let j = 0; j < floors; j++) {
          for (const side of sides) {
            p.box(
              side * w * 0.306,
              j * H + H * 0.49,
              s * (d / 2 + 0.15),
              w * 0.202,
              H * 0.42,
              0.17,
              wood,
            )
            p.box(
              side * w * 0.306,
              j * H + H * 0.49,
              s * (d / 2 + 0.24),
              w * 0.172,
              H * 0.346,
              0.07,
              '#9e7350',
              0,
              'window',
            )
          }
        }
        p.box(s * w * 0.46, h * 0.5, d * 0.5, 0.24, h, 0.29, wood)
      }
    })
    if (bazaar) {
      p.add('cube', 0, H * 0.73, d * 0.5 + 1, w * 0.9, 0.15, 2.5, canopy, 0, 'clay', 0.28)
      p.box(0, H * 0.73 - 0.44, d * 0.5 + 2.15, w * 0.91, 0.44, 0.155, canopy)
      for (const side of sides) {
        p.box(side * w * 0.436, H * 0.32, d * 0.5 + 1.99, 0.112, H * 0.65, 0.112, wood)
        if (floors > 1) lamp(p, side * w * 0.356, H + 1.22, d * 0.5 + 0.45, 0.85)
      }
      p.detail(2, () => {
        p.box(-w * 0.33, 1, d * 0.5 + 1.135, w * 0.27, 1.23, 1.48, wood)
        p.box(w * 0.366, H * 0.65, d * 0.5 + 0.87, 0.94, 2.25, 0.15, '#d6a764')
        for (let j = 0; j < 3; j++)
          p.box(w * 0.366, H * 0.65 + (j - 1) * 0.58, d * 0.5 + 0.96, 0.26, 0.34, 0.05, wood)
        for (let j = -1; j <= 1; j++)
          p.add(
            'leaf',
            -w * 0.33 + j * 0.6,
            1.79,
            d * 0.5 + 1.14,
            0.72,
            0.58,
            0.72,
            j === 1 ? '#d97c33' : '#cda446',
          )
      })
    }
  })
}
export function stall(p: Pen, x: number, z: number, yaw: number) {
  const r = p.pick(p.palette.cloth)
  p.at(x, 0, z, yaw, 1, () => {
    p.box(0, 0.65, 0, 3.7, 1.3, 1.6, '#92613e')
    p.box(0, 1.26, 0, 4, 0.15, 1.76, '#e7b781')
    for (const s of sides) {
      p.box(s * 1.81, 1.55, 0, 0.13, 3.1, 0.13, p.palette.wood)
      p.add('cube', 0, 3.05, s * 0.78, 4.5, 0.095, 1.73, r, 0, 'clay', s * 0.32)
      p.box(0, 2.64, s * 1.56, 4.55, 0.38, 0.095, r)
    }
    p.block(0, 0, 3.7, 1.63)
    p.detail(2, () => {
      for (let j = -2; j <= 2; j++)
        p.add(
          'crown',
          j * 0.61,
          1.54,
          0,
          0.67,
          0.4,
          0.93,
          p.pick(['#bb3128', '#e39b3d', '#99a55b']),
        )
    })
  })
}
export function market(p: Pen) {
  p.box(0, 0.07, 0, 92, 0.11, 74, p.palette.road, 0, 'dust')
  for (const s of sides) {
    for (const j of [-3, -2, -1, 1, 2, 3])
      shop(p, j * 11.7, s * 29, 10.1, 10, s === 1 ? Math.PI : 0, true, p.pick([1, 1, 2]))
    for (const z of [-13, -6.5, 0, 6.5, 13]) {
      stall(p, s * 11, z, (-s * Math.PI) / 2)
      stall(p, s * 25, z, (s * Math.PI) / 2)
    }
    for (const z of [-13, 13]) tree(p, s * 39, z, 9)
    p.at(s * 42, 0, 0, Math.PI / 2, 1, () => {
      p.post(-4.4, 3.1, 0, 0.55, 6.2, p.palette.red)
      p.post(4.4, 3.1, 0, 0.55, 6.2, p.palette.red)
      p.box(0, 5.65, 0, 10, 1.5, 1.7, p.palette.beam)
      roof(p, 6.3, 14, 4, 2, p.palette.roof)
    })
  }
}
