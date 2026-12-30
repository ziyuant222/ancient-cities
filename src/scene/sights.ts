import type { Site } from '../types'
import { baysOf, levelsOf } from '../catalog.mjs'
import {
  balustrade,
  corridor,
  hall,
  lamp,
  pavilion,
  plinth,
  roof,
  sides,
  steps,
} from './architecture'
import { shop, tree, market, stall } from './life'
import type { Pen } from './pen'
import { radians, tint } from './geometry'
const TAU = 2 * Math.PI
function palace(p: Pen, bays: number) {
  const pal = p.palette
  p.box(0, 0.065, 8, 153, 0.09, 114, '#ddc49c', 0, 'stone')
  plinth(p, 83, 45, 9, 2)
  p.at(0, 9, 0, 0, 1, () => hall(p, 55, 24, 11, bays, 2))
  for (const side of sides) {
    const x = side * 59
    p.at(x, 0, 27, 0, 1, () => {
      plinth(p, 25, 25, 7)
      p.at(0, 7, 0, 0, 1, () => hall(p, 15, 13, 7.8, 5, 2))
    })
    p.block(x, 6, 9, 28)
    p.block(side * 46, -6, 28, 9)
    p.box(x, 3.15, 6, 9, 6.3, 28, pal.wall)
    p.box(side * 46, 3.15, -6, 28, 6.3, 9, pal.wall)
    corridor(p, x, 6.3, 6, 24, Math.PI / 2)
    corridor(p, side * 46, 6.3, -6, 29)
    for (let j = 0; j < 4; j++) tree(p, side * (37 + j * 3), 32 + j * 5, 8 + j * 0.77, 'pine')
    for (let j = 0; j < 7; j++) {
      p.post(side * 25, 5.6, 31 + j * 7, 0.32, 11.2, '#c4371b')
      p.box(side * 25, 10.86, 31 + j * 7, 2.86, 0.14, 0.14, pal.gold)
      p.box(side * 25, 8.38, 31 + j * 7, 2.1, 4.86, 0.087, j % 2 ? '#c9321f' : '#d67923')
      p.add('leaf', side * 25, 8.35, 31 + j * 7, 1.16, 1.4, 0.12, '#ffd16f')
    }
  }
}
function gate(p: Pen, f: Site, bays: number) {
  const pal = p.palette,
    h = 10,
    imperial = p.city.theme === 'capital',
    n = bays >= 9 ? 5 : 3,
    W = 66,
    d = 14,
    door = 5.5
  const width = (W - n * door) / (n + 1)
  for (let i = 0; i <= n; i++) {
    const x = -W / 2 + width / 2 + i * (width + door)
    p.box(x, h / 2, 0, width, h, d, pal.wall)
    p.block(x, 0, width, d)
    if (i < n) {
      const X = x + width / 2 + door / 2
      p.box(X, h - 1.3, 0, door, 2.6, d, pal.wall)
      for (const s of sides) {
        p.box(X + s * (door / 2 - 0.14), 3.45, 0, 0.32, 6.91, d + 0.34, pal.wood)
        if (imperial)
          p.add('cube', X + s * 2, 6.95, 0, 2.36, 1.1, d + 0.025, pal.wall, 0, 'clay', 0, -s * 0.74)
      }
      p.box(X, 7.37, 0, door, 0.5, d + 0.37, pal.wood)
    }
  }
  p.box(0, h, 0, W + 0.56, 0.57, d + 0.58, pal.stone)
  p.box(0, 0.35, 0, 0.01, 0.05, 0.01, pal.stone)
  p.at(0, h + 0.29, 0, 0, 1, () =>
    hall(p, Math.min(48, bays * 5.15), 11.9, 7.57, bays, f.levels ?? 2),
  )
  for (const side of sides) {
    p.detail(1, () => balustrade(p, 0, h + 0.3, side * 7.08, W))
    if (f.id === 'wumen' && p.city.id === 'beijing') {
      p.box(side * 33, 5, 15, 9, 10, 41, pal.wall)
      p.block(side * 33, 15, 9, 41)
      corridor(p, side * 33, 10, 13, 36, Math.PI / 2)
      for (const z of [-3, 34]) p.at(side * 33, 10, z, 0, 1.25, () => pavilion(p, 10))
    }
  }
  p.shadow(0, 0, 86, 32)
}
function tower(p: Pen, f: Site, bays: number) {
  const count = f.levels ?? 3,
    base = f.id === 'gulou' || f.id === 'zhonglou' ? 8 : 1.1
  plinth(p, 32, 25, base, 1, base > 2)
  for (let j = 0; j < count; j++) {
    const w = 23 * (1 - (0.37 * j) / count),
      d = w * 0.69
    p.at(0, base + j * 8.6, 0, 0, 1, () => {
      hall(p, w, d, 6.3, bays)
      if (j > 0) {
        p.box(0, 0, 0, w + 3, 0.53, d + 3, '#965632')
        for (const s of sides) balustrade(p, 0, 0, (s * (d + 2.6)) / 2, w + 2.6, 0, p.palette.red)
      }
    })
  }
}
function pagoda(p: Pen, f: Site) {
  const n = f.levels ?? levelsOf(f.kind) ?? 5,
    brick = f.kind === 'brick',
    iron = f.kind === 'iron'
  const color = brick ? '#d7ae7d' : iron ? '#784d3b' : '#a94126'
  const h = iron ? 3.9 : brick ? 7.3 : 7.9
  const pal = p.palette
  p.block(0, 0, brick ? 21 : 15, brick ? 21 : 15)
  plinth(p, brick ? 29 : 25, brick ? 29 : 25, 2, 1, true)
  for (const side of sides)
    for (const j of [-1, 0, 1]) tree(p, side * 18, 14 * j, p.rand(9, 15), brick ? 'pine' : 'round')
  for (let i = 0; i < n; i++) {
    const k = 1 - (0.57 * i) / n,
      w = (iron ? 14 : brick ? 21 : 15) * k,
      y = i * h + 2
    p.at(0, y, 0, 0, 1, () => {
      if (brick) {
        p.box(0, h * 0.49, 0, w, h * 0.99, w, color)
        for (const side of sides) {
          p.box(0, h * 0.9, 0, w + 1, 0.35, w + 1, '#b48762')
          p.box(0, h * 0.99, 0, w + 1.6, 0.34, w + 1.6, '#e5bd8c')
          p.box(0, h * 0.33, side * (w / 2 + 0.055), w * 0.117, h * 0.48, 0.19, pal.wood)
          p.box(side * (w / 2 + 0.055), h * 0.33, 0, 0.19, h * 0.48, w * 0.117, pal.wood)
          for (let j = -2; j <= 2; j++) {
            p.box(((j + 0.41) * w) / 6, h * 0.445, (side * w) / 2, 0.33, h * 0.86, 0.48, '#e4b784')
            p.box((side * w) / 2, h * 0.445, ((j + 0.41) * w) / 6, 0.48, h * 0.86, 0.33, '#e4b784')
          }
        }
      } else {
        p.add('pole', 0, h * 0.41, 0, w, h * 0.83, w, color, Math.PI / 8)
        p.add(
          'pole',
          0,
          h * 0.68,
          0,
          w * 1.13,
          h * 0.12,
          w * 1.13,
          iron ? '#684235' : pal.beam,
          Math.PI / 8,
        )
        p.add(
          'cone',
          0,
          h * 0.692,
          0,
          w * 1.46,
          h * (i === n - 1 ? 0.75 : 0.47),
          w * 1.46,
          iron ? '#64483a' : pal.roof,
          Math.PI / 8,
          'tile',
        )
        p.add(
          'pole',
          0,
          h * 0.68,
          0,
          w * 1.43,
          0.24,
          w * 1.43,
          iron ? '#af7848' : pal.gold,
          Math.PI / 8,
        )
        for (let j = 0; j < 8; j++)
          p.at(0, 0, 0, (j * TAU) / 8, 1, () => {
            p.box(
              0,
              h * 0.344,
              w * 0.463,
              w * 0.16,
              h * 0.39,
              0.21,
              '#513126',
              0,
              iron ? 'clay' : 'window',
            )
            if (!iron) {
              p.box(0.19 * w, h * 0.36, w * 0.46, 0.39, h * 0.69, 0.41, pal.red)
              p.box(0, 0.32, w * 0.558, w * 0.477, 0.31, 0.36, pal.gold)
              if (i > 0 && i < n - 1) lamp(p, 0, h * 0.51, w * 0.59, 0.58)
            }
          })
      }
    })
  }
  const Y = n * h + 2 + (brick ? 0 : h * 0.32)
  p.add('spire', 0, Y + 3.2, 0, brick ? 5 : 2.21, 7, brick ? 5 : 2.21, pal.gold)
  for (let j = 0; j < 5; j++) p.post(0, Y + 1.05 + j * 0.68, 0, (6 - j) * 0.52, 0.32, '#935833')
  p.add('ball', 0, Y + 6.59, 0, 1.24, 1.5, 1.24, pal.gold)
}
function qinian(p: Pen) {
  const pal = p.palette
  for (let j = 0; j < 3; j++) {
    const r = 38 - 4 * j,
      y = 2 * j + 1
    p.terrace(2 * r, 2 * r, y + 1, true)
    p.add('round', 0, y, 0, 2 * r, 2, 2 * r, pal.stone)
    p.add('round', 0, y + 0.8, 0, 2 * r + 0.7, 0.39, 2 * r + 0.7, '#f4edda')
    for (let i = 0; i < 36; i++)
      if (i % 9 !== 0)
        p.at(0, y + 1, 0, (TAU * i) / 36, 1, () =>
          balustrade(p, 0, 0, r - 0.58, ((r - 0.55) * TAU) / 36),
        )
  }
  p.block(0, 0, 25, 25)
  for (let i = 0; i < 4; i++)
    p.at(0, 0, 0, i * Math.PI * 0.5, 1, () => steps(p, 0, 29, 0, 6, 5.6, 13))
  p.add('round', 0, 11.75, 0, 25, 11.5, 25, pal.red)
  for (let i = 0; i < 12; i++)
    p.at(0, 6, 0, (TAU * i) / 12, 1, () => {
      p.post(0, 4.86, 14.3, 0.9, 9.72, pal.red)
      p.box(2.94, 3.68, 11.97, 4.85, 6.7, 0.74, '#7a2419', 0.26)
      p.box(2.98, 4.81, 12.1, 4.2, 3.4, 0.75, '#b0873a', 0.26, 'window')
    })
  for (let j = 0; j < 3; j++) {
    const r = 19 - j * 3.77,
      y = 15 + j * 5.53
    p.add('round', 0, y - 0.2, 0, r * 1.72, 2.72, r * 1.72, '#2d625c')
    p.add('round', 0, y + 0.93, 0, r * 2, 0.53, r * 2, '#cba053')
    p.add('rotunda', 0, y + 1.16, 0, r * 2, 10 - j * 1.5, r * 2, '#26578b', 0, 'tile')
    for (let i = 0; i < 36; i++)
      p.at(0, y, 0, (i * TAU) / 36, 1, () => p.box(0, -0.2, r * 0.87, 0.36, 1.24, 1.13, pal.gold))
  }
  p.add('ball', 0, 34.17, 0, 2.43, 3.28, 2.43, pal.gold)
  p.add('spire', 0, 36, 0, 1.48, 3.33, 1.48, pal.gold)
}
function bridge(p: Pen, f: Site) {
  const isArch = f.kind === 'bow',
    multi = f.kind === 'five' || f.kind === 'seven',
    stone = f.kind === 'stone' || (multi && p.city.theme === 'capital'),
    pal = p.palette
  for (const i of f.kind === 'seven' ? [-3, -2, -1, 0, 1, 2, 3] : multi ? [-2, -1, 0, 1, 2] : [0]) {
    const width = multi ? (i === 0 ? 12 : 8) : stone ? 24 : 12,
      length = multi ? 28 : stone ? 51 : 55
    const h = (v: number) => 0.25 + (1 - v * v * 4) * (isArch ? 8 : multi ? 1.5 : 2.85)
    const color = stone ? '#cebca3' : '#935434',
      post = stone ? pal.stone : '#97381e'
    p.at(i * 17 * (Math.abs(i) === 3 ? 1.23 : 1), 0, 0, 0, 1, () => {
      const b = p.base
      p.ground.bridges.push({
        x: b.x,
        z: b.z,
        angle: b.a,
        width: width * b.s,
        len: length * b.s,
        high: (t) => (h(t) + 0.27) * b.s,
      })
      const n = isArch ? 40 : multi ? 12 : 22
      for (let j = 0; j < n; j++) {
        const t = j / n - 0.5,
          T = (j + 1) / n - 0.5,
          y = h(t),
          Y = h(T),
          d = length / n
        const z = t * length,
          Z = T * length
        p.add(
          'cube',
          0,
          (y + Y) / 2,
          (z + Z) / 2,
          width,
          0.54,
          Math.hypot(d, Y - y) + 0.16,
          j % 2 ? color : tint(color, 0.95),
          0,
          'clay',
          -Math.atan2(Y - y, d),
        )
        for (const side of sides) {
          const x = side * (width / 2 - 0.17)
          p.line([x, y + 1.61, z], [x, Y + 1.61, Z], 0.24, post)
          p.line([x, y + 0.79, z], [x, Y + 0.79, Z], 0.16, post)
          if (j % 2 === 0) {
            p.post(x, y + 0.92, z, 0.28, 1.98, post)
            p.add('leaf', x, y + 1.94, z, 0.46, 0.51, 0.46, stone ? pal.stone : pal.gold)
            if (isArch && j % 6 === 2) {
              p.post(x, y + 2.41, z, 0.15, 4.38, pal.wood)
              lamp(p, x, y + 3.65, z, 0.86)
            }
          }
          if (isArch && j % 5 === 0) {
            const U = (j + 5) / n - 0.5
            p.line([x, y - 0.77, z], [x, h(U) - 0.77, U * length], 0.77, pal.wood)
            p.line([x, y - 0.42, z], [x, h(U) - 2.12, U * length], 0.42, color)
            p.line([x, y - 2.12, z], [x, h(U) - 0.42, U * length], 0.42, color)
            p.box(0, y - 1.08, z, width + 1.15, 0.58, 0.58, color)
          }
          if (!isArch && j % 3 === 0)
            p.post(x * 0.87, y / 2, z, stone ? 1.55 : 0.69, y, stone ? '#9b8c7b' : '#65432c')
        }
      }
      for (const s of sides) {
        p.box(0, 0.54, s * length * 0.416, width + 0.98, 1.18, 2.16, stone ? '#998974' : '#a36f48')
        if (isArch) for (const a of sides) stall(p, a * 8.3, s * 29, (-a * Math.PI) / 2)
      }
    })
  }
}
export function sight(p: Pen, f: Site) {
  p.site = f.id
  p.at(f.at[0], 0, f.at[1], (f.angle ?? 0) * radians, f.size ?? 1, () => {
    const bays = f.bays ?? baysOf(f.kind) ?? 7
    switch (f.kind) {
      case 'palace':
        palace(p, bays)
        break
      case 'hall': {
        plinth(p, 82, 49, 7, 3)
        p.at(0, 7, 0, 0, 1, () => hall(p, 49, 23, 10, bays, f.levels ?? 2))
        for (const s of sides) {
          corridor(p, s * 50, 0, 0, 80, Math.PI / 2)
          for (let j = 0; j < 5; j++) tree(p, s * 45, j * 14 - 30, 8, 'pine')
        }
        break
      }
      case 'courtgate': {
        plinth(p, 49, 14, 2.1)
        steps(p, 0, -7, 0, 2.1, 10, 2.667, Math.PI)
        p.at(0, 2.1, 0, 0, 1, () => hall(p, 39, 12, 7.3, bays, 2, p.palette.roof, true))
        for (const side of sides) {
          corridor(p, side * 39, 0, 0, 29)
          p.box(side * 14, 5, 0, 17, 6.2, 0.62, p.palette.red)
          p.block(side * 14, 0, 17, 0.62)
          for (let j = 0; j < 4; j++) {
            const x = side * (6.3 + j * 4.2)
            p.box(x, 5.1, 0.4, 3.3, 4.4, 0.44, p.palette.wood)
            p.box(x, 5.4, 0.69, 2.93, 2.9, 0.12, '#826345', 0, 'window')
          }
        }
        break
      }
      case 'gate':
        gate(p, f, bays)
        break
      case 'tower':
        tower(p, f, bays)
        break
      case 'pagoda':
      case 'iron':
      case 'brick':
        pagoda(p, f)
        break
      case 'circle':
        qinian(p)
        break
      case 'seven':
      case 'five':
      case 'bow':
      case 'stone':
        bridge(p, f)
        break
      case 'watergate': {
        for (const s of sides) {
          p.box(0, 4.85, s * 27, 13, 9.7, 14, p.palette.wall)
          p.block(0, s * 27, 13, 14)
        }
        p.box(0, 10.6, 0, 12, 3.7, 64, p.palette.wall)
        p.at(0, 12.45, 0, Math.PI / 2, 1, () => hall(p, 31, 9, 7, 7))
        break
      }
      case 'garden':
      case 'temple': {
        p.box(0, 0.061, 0, 77, 0.065, 73, '#d6c292', 0, 'stone')
        p.at(0, 0, -19, 0, 1, () => {
          plinth(p, 43, 19, 2, 1, false)
          p.at(0, 2, 0, 0, 1, () => hall(p, 29, 12, 7.9, bays))
        })
        for (const s of sides) {
          corridor(p, s * 32, 0, 0, 60, Math.PI / 2)
          for (let j = 0; j < 4; j++)
            tree(p, s * 23, j * 9 - 4, p.rand(8, 13), f.kind === 'garden' ? 'flower' : 'pine')
        }
        if (f.kind === 'garden') {
          p.add('round', 0, 0.13, 13, 43, 0.17, 26, p.palette.water)
          p.at(0, 0.27, 13, 0, 1.24, () => pavilion(p, 11))
          p.box(0, 0.38, 26, 3, 0.26, 17, p.palette.wood)
        } else p.at(0, 0, 28, 0, 1, () => hall(p, 15, 7, 5, 3, 1, p.palette.roof, true))
        break
      }
      case 'pavilion':
        pavilion(p, 16)
        break
      case 'market':
        market(p)
        break
      case 'street':
        for (const s of sides)
          for (let j = -3; j <= 3; j++)
            shop(p, 14 * s, j * 10, 9.18, 9, (-s * Math.PI) / 2, true, 2)
        break
      case 'causeway':
        for (const i of [-2, -1, 0, 1, 2, 3])
          p.at(0, 0, i * 55 - 24, 0, 0.47, () => bridge(p, { ...f, kind: 'stone' }))
        break
    }
  })
  p.site = ''
}
