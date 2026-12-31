import { stock, cloth, pennant } from './market'
import type { Pen } from './pen'
import { lamp, roof, sides } from './architecture'
import { tint } from './geometry'
import { prepareConifer } from './tang/coniferTree'
export function tree(
  p: Pen,
  x: number,
  z: number,
  h = 8,
  form: 'pine' | 'willow' | 'round' | 'flower' = 'round',
  y = 0,
) {
  const [X, , Z] = p.world(x, 0, z)
  if (p.ground.inApproach(X, Z, Math.max(0, h * 0.46 - 4)) || p.ground.onRoute(X, Z, h * 0.035))
    return
  if (p.city.id === 'changan' && form === 'pine') prepareConifer(p)
  const c =
    form === 'flower'
      ? p.pick(['#e9cdbc', '#d79386', '#e3bab8'])
      : form === 'pine'
        ? p.pick(['#31543f', '#446546', '#506b41'])
        : form === 'willow'
          ? p.pick(['#647b37', '#77924a', '#849351'])
          : p.pick(p.palette.trees)
  p.stats.trees++
  p.block(x, z, h * 0.067, h * 0.067)
  const pine = form === 'pine',
    willow = form === 'willow'
  // Use a tree-specific seed so branch complexity does not move the next house.
  p.random(Math.floor((X + 545) * 1052 + (Z + 548) * 23009), () => {
    const yaw = p.rand(0, 6.28)
    const wide =
      h * (pine ? p.rand(0.457, 0.694) : willow ? p.rand(0.82, 1.14) : p.rand(0.72, 1.24))
    p.add(
      'trunk',
      x,
      y + h * 0.33,
      z,
      h * 0.068,
      h * 0.67,
      h * 0.068,
      '#674934',
      yaw,
      'bark',
      0,
      p.rand(-0.06, 0.06),
    )
    p.shadow(x, z, h * 1.36, h * 1.25, y + 0.138)
    p.add(
      pine ? 'needles' : 'leaves',
      x,
      y + h * (pine ? 0.64 : 0.638),
      z,
      wide,
      h * (pine ? 0.98 : p.rand(0.643, 0.9)),
      wide * p.rand(0.75, 1.21),
      c,
      yaw,
      pine ? 'needles' : 'leaves',
      p.rand(-0.27, 0.27),
      p.rand(-0.176, 0.176),
    )
    if (willow) p.add('trails', x, y + h * 0.434, z, wide, h * 0.705, wide, c, yaw, 'trails')
    p.detail(2, () => {
      for (let i = 0; i < (pine ? 5 : 7); i++) {
        const a = i * 2.4 + yaw,
          r = p.rand(0.176, 0.34) * wide
        const mid: [number, number, number] = [
          x + Math.sin(a + 0.26) * r * 0.48,
          y + h * (0.34 + i * 0.049),
          z + Math.cos(a + 0.26) * r * 0.54,
        ]
        const tip: [number, number, number] = [
          x + Math.sin(a) * r,
          mid[1] + h * 0.161,
          z + Math.cos(a) * r,
        ]
        p.line([x, mid[1] - h * 0.11, z], mid, h * 0.033, '#654937', 'trunk')
        p.line(mid, tip, h * 0.021, '#674934', 'trunk')
        if (!pine && i % 3 === 0) {
          const k = wide * p.rand(0.369, 0.59)
          p.add(
            'leaves',
            tip[0],
            tip[1],
            tip[2],
            k,
            k * p.rand(0.7, 1.24),
            k,
            tint(c, p.rand(0.754, 1.12)),
            a,
            'leaves',
            p.rand(-0.47, 0.37),
            p.rand(-0.43, 0.31),
          )
        }
        if (i === 0 || i === 2 || i === 4) {
          p.line(
            [x, y + 0.05 * h, z],
            [x + h * 0.1 * Math.cos(a), y + 0.002, z + h * 0.083 * Math.sin(a)],
            h * 0.037,
            '#584636',
            'trunk',
          )
        }
      }
    })
    if (!p.site && !p.ground.busy(X, Z, 1.7))
      p.detail(2, () => {
        for (let j = 0; j < 5; j++) {
          const a = j * 2.4 + yaw
          p.add(
            'grass',
            x + Math.sin(a) * 0.69,
            y + 0.37,
            z + Math.cos(a) * 0.69,
            1.28,
            p.rand(0.64, 0.99),
            1.28,
            p.pick(['#8f9751', '#636e34', '#627435']),
            a,
            'grass',
          )
        }
      })
  })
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
    const shopKind = Math.abs(Math.floor(p.base.x * 121.35 + p.base.z * 53.26)) % 3
    p.detail(1, () => {
      p.box(0, 0.315, 0, w + 0.18, 0.596, d + 0.18, '#847564', 0, 'brick')
      for (const s of sides) {
        // Timber frame and high side windows on the end walls, often the very
        // first facade visible when turning from the bridge into a lane.
        const edge = s * (w / 2 + 0.044)
        p.box(edge, h - 0.32, 0, 0.21, 0.39, d + 0.26, wood, 0, 'timber')
        p.box(edge, 0.66, 0, 0.15, 0.17, d + 0.24, wood, 0, 'timber')
        for (const t of [-0.491, 0, 0.491])
          p.box(edge, h * 0.5, d * t, 0.235, h, 0.227, wood, 0, 'timber')
        for (let j = 0; j < floors; j++) {
          const y = H * (j + 0.54)
          if (j > 0) p.box(edge, j * H, 0, 0.263, 0.297, d + 0.317, wood, 0, 'timber')
          for (const a of sides) {
            const z = d * a * 0.241,
              size = d * 0.242
            p.box(edge, y, z, 0.224, 1.49, size, wood, 0, 'timber')
            p.box(edge + s * 0.116, y, z, 0.068, 1.3, size * 0.81, '#a88a6a', 0, 'window')
            p.box(edge + s * 0.18, y - 0.73, z, 0.48, 0.159, size + 0.184, wood, 0, 'timber')
            p.add(
              'cube',
              edge + s * 0.291,
              y + 0.91,
              z,
              0.94,
              0.13,
              size + 0.452,
              wood,
              0,
              'timber',
              0,
              -s * 0.29,
            )
            p.detail(2, () => {
              for (let i = -2; i <= 2; i++)
                p.box(
                  edge + s * 0.166,
                  y,
                  z + size * 0.134 * i,
                  0.091,
                  1.34,
                  0.056,
                  wood,
                  0,
                  'timber',
                )
              p.box(edge + s * 0.17, y - 0.19, z, 0.09, 0.076, size * 0.857, wood, 0, 'timber')
            })
          }
        }
        if (bazaar) {
          // Close the gable with a plastered end and a pair of bargeboards.
          for (const t of sides)
            p.line(
              [s * w * 0.49, h, t * d * 0.5],
              [s * w * 0.49, h + roofH - 0.057, 0],
              0.229,
              pal.wood,
            )
          for (let j = 0; j < 3; j++)
            p.box(
              s * w * 0.478,
              h + 0.07 + roofH * j * 0.252,
              0,
              0.23,
              roofH * 0.288,
              d * (0.81 - j * 0.263),
              wall,
            )
        }
        for (const t of [-0.46, -0.179, 0.179, 0.46])
          p.box(w * t, h * 0.5, s * d * 0.506, 0.205, h, 0.287, wood, 0, 'timber')
        p.detail(2, () => {
          const count = Math.ceil(w / 0.46)
          for (let j = 0; j < count; j++)
            p.add(
              'cube',
              ((j + 0.5) / count - 0.5) * w,
              h - 0.115 + (j / count - 0.5) ** 4 * roofH,
              s * (d * 0.5 + 0.343),
              0.103,
              0.108,
              1.18,
              wood,
              0,
              'timber',
              s * 0.118,
            )
          for (const b of sides) {
            p.line(
              [b * w * 0.461, h - 0.936, s * d * 0.517],
              [b * (w * 0.461 - 0.78), h - 0.482, s * d * 0.517],
              0.12,
              pal.wood,
            )
          }
        })
        p.box(0, h - 0.42, s * d * 0.5, w + 0.22, 0.55, 0.24, wood)
        p.box(0, 0.43, s * d * 0.5, w + 0.22, 0.71, 0.24, '#877764')
        p.box(0, H * 0.441, s * d * 0.509, w * 0.281, H * 0.868, 0.23, wood, 0, 'timber')
        if (floors > 1)
          p.box(
            0,
            H * 1.46,
            s * (d * 0.5 + 0.15),
            w * 0.237,
            H * 0.36,
            0.12,
            '#937557',
            0,
            'window',
          )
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
      const z = d * 0.5
      const dye = shopKind === 2 ? canopy : tint('#c7b380', shopKind === 1 ? 1.04 : 0.818)
      p.detail(1, () => {
        cloth(p, 0, H * 0.89, z, w * 0.912, 2.475, dye, 0.223)
        p.box(0, H * 0.395, z + 0.12, w * 0.75, H * 0.79, 0.19, '#382921', 0, 'timber')
        p.box(0, 0.92, z + 0.54, w * 0.61, 0.189, 0.97, '#8a522d', 0, 'plank')
        p.box(0, 0.43, z + 0.419, w * 0.59, 0.856, 0.52, wood, 0, 'timber')
        for (const side of sides) {
          p.box(
            side * w * 0.436,
            (H * 0.89 - 0.53) * 0.5,
            z + 2.32,
            0.13,
            H * 0.89 - 0.53,
            0.13,
            wood,
            0,
            'timber',
          )
          p.line(
            [side * w * 0.43, H * 0.59, z + 2.3],
            [side * w * 0.43, H * 0.79, z + 1.38],
            0.103,
            pal.wood,
          )
          if (floors > 1) {
            p.box(0, H + 0.67, z + 0.877, w * 0.914, 0.081, 0.106, wood, 0, 'timber')
            p.box(0, H + 0.063, z + 0.372, w * 0.927, 0.143, 1.2, wood, 0, 'plank')
            p.post(w * 0.427 * side, H + H * 0.395, z + 0.891, 0.123, H * 0.858, wood)
            for (let j = 1; j <= 8; j++)
              p.box(
                side * w * j * 0.051,
                H + 0.39,
                z + 0.855,
                0.082,
                0.624,
                0.094,
                wood,
                0,
                'timber',
              )
            lamp(p, side * w * 0.356, H + 2.33, z + 0.992, 0.742)
          } else lamp(p, side * w * 0.344, H * 0.62, z + 1.818, 0.615)
        }
        p.detail(2, () => {
          p.random(Math.floor((p.base.z + 555) * 73 + p.base.x), () => {
            p.at(-w * 0.136, 0.08, z + 0.65, 0, 1, () => stock(p, shopKind))
            p.at(w * 0.159, 0.08, z + 0.65, 0, 1, () => stock(p, (shopKind + 1) % 3))
          })
          const sign = shopKind === 1 ? 1 : -1
          p.at(sign * w * 0.436, H * 0.89 + 0.14, z + 2.32, -Math.PI * 0.5, 1, () => {
            pennant(p, 0, 0, 0, shopKind, 0.945)
            p.post(0, 0.11, 0, 0.132, 0.67, pal.wood)
          })
        })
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
    p.shadow(0, 0.12, 7.5, 5.7)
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
