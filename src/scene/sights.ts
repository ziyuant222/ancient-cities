import { pagodaBody, imperialApproach } from './tang/monument'
import { zhuqueBridges } from './tang/crossing'
import { gate } from './gatehouse'
import { bridgeMarket, timberArch } from './market'
import { imperialTerrace } from './court'
import { towerWoodwork } from './tower'
import { peakHeight } from './hill'
import { paving } from './craft'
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
// The 1995 excavation found the sides of a paired ascent. The turns, grades and
// widths below are illustrative. The deck and the collision plane share one profile.
function dragonTail(p: Pen, side: number) {
  const c = p.palette.stone
  const nodes = [
    [34, 22.42, 10.5],
    [35.5, 38, 7.2],
    [35.5, 41, 7.2],
    [32.85, 57, 3.62],
    [32.85, 60, 3.62],
    [34, 77.5, 0.12],
  ]
  for (let i = 1; i < nodes.length; i++) {
    const [x0, z0, y0] = nodes[i - 1],
      [x1, z1, y1] = nodes[i]
    const x = (x0 + x1) * 0.5 * side,
      z = (z0 + z1) * 0.5,
      h = (y1 + y0) / 2
    const len = Math.hypot(x1 - x0, z1 - z0),
      fall = y0 - y1
    const a = Math.atan2((x1 - x0) * side, z1 - z0)
    p.at(x, 0, z, a, 1, () => {
      const b = p.base
      p.ground.bridges.push({
        x: b.x,
        z: b.z,
        angle: b.a,
        width: 8.4 * b.s,
        len: (len + 1.3) * b.s,
        high: (t) => b.y + Math.max(y1, Math.min(y0, h - (fall * t * (len + 1.3)) / len)) * b.s,
      })
      const grade = Math.atan2(fall, len)
      const slant = Math.hypot(len, fall)
      p.add('cube', 0, h - 0.25, 0, 8.62, 0.5, slant + 0.81, '#998876', 0, 'stone', grade)
      for (const edge of sides) {
        const u = 4.19 * edge
        p.add('cube', u, h - 0.023, 0, 0.44, 0.36, slant + 0.64, c, 0, 'rock', grade)
        for (const rise of [0.48, 0.99])
          p.line([u, y0 + rise, -len / 2], [u, y1 + rise, len / 2], 0.175, c)
        const count = Math.ceil(len / 2.3)
        for (let j = 0; j <= count; j++) {
          const t = j / count
          p.box(u, y0 - fall * t + 0.6, (t - 0.5) * len, 0.26, 1.25, 0.26, c)
          p.add('leaf', u, y0 - fall * t + 1.26, (t - 0.5) * len, 0.35, 0.37, 0.35, c)
        }
      }
      // Narrow vertical courses fill the wedge under the ramp, without a slanted seam.
      const n = Math.ceil(len / 0.54)
      for (let j = 0; j < n; j++) {
        const t = (j + 0.5) / n,
          y = Math.max(0.01, y0 - t * fall - 0.16)
        p.box(0, y * 0.5, (t - 0.5) * len, 8.38, y, len / n + 0.002, '#897869', 0, 'brick')
      }
      p.shadow(0, 0, 13, len * 1.55)
    })
  }
}
function hanyuanBase(p: Pen) {
  const c = p.palette.stone
  p.box(0, 5.24, 0, 83, 10.48, 45, '#847568', 0, 'brick')
  for (const h of [0.38, 3.54, 7.08, 10.32]) {
    p.box(0, h, 0, 83.42, 0.3, 45.42, '#998979', 0, 'brick')
    p.box(0, h - 0.22, 0, 83.15, 0.14, 45.15, '#66574b', 0, 'brick')
  }
  p.box(0, 10.44, 0, 83.55, 0.14, 45.5, '#a69b89', 0, 'stone')
  p.box(0, 0.132, 23.76, 60, 0.044, 2.55, '#958575', 0, 'stone')
  p.terrace(83, 45, 10.5)
  balustrade(p, 0, 10.5, 22.29, 59.46)
  balustrade(p, 0, 10.5, -22.29, 82)
  for (const s of sides) {
    balustrade(p, s * 41.26, 10.5, 0, 44.7, Math.PI / 2, c)
    balustrade(p, s * 39.79, 10.5, 22.33, 2.94)
    dragonTail(p, s)
  }
  p.shadow(0, 0, 112, 81)
}
function palace(p: Pen, bays: number, layers: number) {
  const pal = p.palette
  p.box(0, 0.065, 8, 153, 0.09, 114, '#ac9577', 0, 'dust')
  const hanyuan = p.city.id === 'changan' && p.site === 'hanyuan'
  if (hanyuan) hanyuanBase(p)
  else plinth(p, 83, 45, 9, 2)
  p.at(0, hanyuan ? 10.5 : 9, 0, 0, 1, () => hall(p, 55, 24, hanyuan ? 12.4 : 11, bays, layers))
  for (const side of sides) {
    const x = side * 59
    p.at(x, 0, 27, 0, 1, () => {
      if (hanyuan) {
        p.box(0, 3.49, 0, 25, 6.98, 25, '#897967', 0, 'brick')
        p.box(0, 6.93, 0, 25.42, 0.17, 25.42, '#aea08b', 0, 'stone')
        p.terrace(25, 25, 7)
        for (const s of sides) balustrade(p, s * 12.19, 7, 0, 24.6, Math.PI / 2)
        balustrade(p, 0, 7, 12.24, 24.48)
      } else plinth(p, 25, 25, 7)
      p.at(0, 7, 0, 0, 1, () => hall(p, 15, 13, 7.8, 5, 2))
    })
    p.block(x, 6, 9, 28)
    p.block(side * 46, -6, 28, 9)
    p.box(x, 3.15, 6, 9, 6.3, 28, pal.wall)
    p.box(side * 46, 3.15, -6, 28, 6.3, 9, pal.wall)
    corridor(p, x, 6.3, 6, 24, Math.PI / 2)
    corridor(p, side * 46, 6.3, -6, 29)
    for (let j = 0; j < 4; j++)
      tree(
        p,
        side * (hanyuan ? 47 + j * 5 : 37 + j * 3),
        (hanyuan ? 45 : 32) + j * 5,
        8 + j * 0.77,
        'pine',
      )
    for (let j = 0; j < 7; j++) {
      p.post(side * 25, 5.6, 31 + j * 7, 0.32, 11.2, '#c4371b')
      p.box(side * 25, 10.86, 31 + j * 7, 2.86, 0.14, 0.14, pal.gold)
      p.add(
        'flag',
        side * 25,
        8.38,
        31 + j * 7,
        2.1,
        4.86,
        0.27,
        j % 2 ? '#b62711' : '#c07a20',
        0,
        'banner',
      )
    }
  }
}
function timeTower(p: Pen, bell: boolean, bays: number, floors: number) {
  const pal = p.palette
  const brick = bell ? '#797467' : '#a44b33'
  const n = bell ? 1 : 3
  const door = bell ? 5.2 : 3.26
  const pier = (30 - n * door) / (n + 1)
  for (let i = 0; i <= n; i++) {
    const x = -15 + (0.5 + i) * pier + i * door
    for (const a of sides) {
      p.box(x, 4.25, a * 6.36, pier, 8.5, 7.17, brick, 0, 'brick')
      p.block(x, a * 6.36, pier, 7.17)
    }
    if (i < n) {
      const c = x + (pier + door) * 0.5
      p.box(c, 7.23, 0, door, 2.54, 19.89, brick, 0, 'brick')
      for (const a of sides)
        p.add(
          'cube',
          c + a * door * 0.353,
          5.68,
          0,
          door * 0.366,
          1.31,
          19.92,
          brick,
          0,
          'brick',
          0,
          -a * 0.74,
        )
    }
  }
  p.box(0, 7.31, 0, 30, 2.38, 5.7, brick, 0, 'brick')
  p.box(0, 8.56, 0, 30.75, 0.5, 20.34, pal.stone)
  p.terrace(30.74, 20.34, 8.81)
  // The terrace is above the passage. Keep the axial vaults open to visitors.
  for (let i = 0; i < n; i++) {
    const x = -15 + (i + 1) * pier + (i + 0.5) * door
    const [X, Y, Z] = p.world(x, 0, 0),
      b = p.base
    p.ground.bridges.push({
      x: X,
      z: Z,
      width: door * b.s,
      len: 20.7 * b.s,
      angle: b.a,
      high: () => Y + 0.1 * b.s,
    })
  }
  const b = p.base
  p.ground.bridges.push({
    x: b.x,
    z: b.z,
    width: 4.94 * b.s,
    len: 31.3 * b.s,
    angle: b.a + Math.PI / 2,
    high: () => b.y + 0.1 * b.s,
  })
  for (const a of sides) {
    balustrade(p, 0, 8.81, 9.92 * a, 30, 0, pal.stone)
    balustrade(p, 15 * a, 8.81, 0, 19.62, Math.PI / 2, pal.stone)
  }
  if (bell) {
    p.box(0, 13.4, 0, 20, 9.31, 12, '#706d63', 0, 'brick')
    for (const s of sides) {
      for (const x of [-6.49, 0, 6.49]) {
        p.box(x, 12.92, s * 6.12, 3.45, 6.51, 0.281, '#312d27', 0, 'timber')
        for (let j = -4; j <= 4; j++)
          p.box(x + j * 0.35, 12.82, s * 6.29, 0.142, 6.5, 0.117, pal.wood)
      }
      p.box(s * 10.06, 12.9, 0, 0.215, 6.49, 3.78, '#332f28', 0, 'timber')
    }
    if (floors > 1) roof(p, 16.4, 27.39, 17.66, 3.12, pal.roof)
    p.box(0, 18.22, 0, 20.31, 2.42, 12.63, '#66625d', 0, 'brick')
    roof(p, 19.51, 24.88, 15.75, 5.19, pal.roof, 'halfHip')
  } else {
    if (floors > 1) p.at(0, 8.81, 0, 0, 1, () => hall(p, 24.7, 13.6, 6.38, bays, 1))
    p.at(0, floors > 1 ? 16.45 : 8.81, 0, 0, 1, () => hall(p, 22.9, 12.2, 6.91, bays, 2))
  }
  p.shadow(0, 0, 46, 37)
}
function tower(p: Pen, f: Site, bays: number) {
  if (p.city.id === 'beijing' && ['gulou', 'zhonglou'].includes(f.id)) {
    timeTower(p, f.id === 'zhonglou', bays, f.levels ?? 2)
    return
  }
  const count = f.levels ?? 3,
    base = 1.1
  plinth(p, 32, 25, base, 1, false)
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
function leifeng(p: Pen, f: Site) {
  const pal = p.palette
  const b = p.base,
    cs = Math.cos(b.a),
    sn = Math.sin(b.a)
  p.ground.hills.push((x, z) => {
    if (Math.abs(x - b.x) > 32 * b.s || Math.abs(z - b.z) > 32 * b.s) return 0
    return (
      b.y +
      peakHeight(((x - b.x) * cs - (z - b.z) * sn) / b.s, ((z - b.z) * cs + (x - b.x) * sn) / b.s) *
        b.s
    )
  })
  p.add('peakHill', 0, 3.25, 0, 64, 6.5, 64, '#697540', 0, 'turf')
  for (const [y, w, h] of [
    [3.25, 26.8, 5.96],
    [3.91, 27.5, 0.33],
    [4.45, 26.9, 0.24],
    [5.81, 27.3, 0.24],
    [6.04, 26.97, 0.15],
    [6.37, 27.42, 0.47],
  ]) {
    p.add(
      'octagon',
      0,
      y,
      0,
      w,
      h,
      w,
      y === 3.25 ? '#897f70' : '#b3a693',
      Math.PI / 8,
      y === 3.25 ? 'ashlar' : 'rock',
    )
  }
  p.terrace(27.42, 27.42, 6.6, 'octagon')
  // Rise from the local slope at the foot of the south stair.
  const foot = peakHeight(0, 18.45)
  steps(p, 0, 12.55, foot, 6.6 - foot, 4.5, 5.9)
  p.at(0, 4.6, 0, 0, 1, () => pagoda(p, f, true))
  p.at(0, 6.6, 0, 0, 1, () => {
    // The timber ambulatory is separate from the masonry core.
    for (let k = 0; k < 8; k++)
      p.at(0, 0, 0, (k * Math.PI) / 4, 1, () => {
        for (const u of [-1, 0, 1]) {
          const x = (u - 0.5) * 3.14
          p.post(x, 0.19, 11.33, 0.67, 0.38, pal.stone)
          p.post(x, 2.14, 11.33, 0.37, 4.08, pal.red)
          p.box(x, 4.12, 11.33, 0.83, 0.44, 0.74, pal.beam)
          p.box(x, 4.4, 11.56, 1.04, 0.23, 1.06, pal.red)
          p.block(x, 11.33, 0.31, 0.31)
        }
        p.box(0, 4.32, 11.38, 9.56, 0.44, 0.44, pal.beam)
        p.box(0, 4.53, 12.64, 10.47, 0.2, 0.39, pal.red)
        for (let j = -11; j <= 11; j++) {
          p.line([j * 0.46, 4.58, 12.82], [j * 0.27, 5.98, 7.05], 0.093, pal.wood)
        }
        p.line([5.28, 4.7, 12.8], [2.88, 6.11, 7], 0.24, pal.tiles[1])
      })
    p.add('octagonEave', 0, 4.71, 0, 28.84, 1.49, 28.84, pal.roof, Math.PI / 8, 'tile')
  })
  p.random(943, () => {
    for (let j = 0; j < 121; j++) {
      const a = j * 2.4,
        r = p.rand(14, 22)
      const x = Math.cos(a) * r,
        z = Math.sin(a) * r,
        Y = peakHeight(x, z)
      const [X, , Z] = p.world(x, 0, z)
      if (Y < 0.25 || (Math.abs(x) < 3.9 && z > 0) || p.ground.wet(X, Z, 1)) continue
      const w = p.rand(0.8, 2.22)
      if (j % 5 === 0) p.add('crown', x, Y - 0.06, z, w, w * 0.88, w * 0.83, '#766b58', a, 'rock')
      else
        p.add(
          'grass',
          x,
          Y + 0.35,
          z,
          1.94,
          1.41,
          2.03,
          p.pick(['#778147', '#969548', '#665f31']),
          a,
          'grass',
        )
    }
  })
}
function pagoda(p: Pen, f: Site, lake = false) {
  const n = f.levels ?? levelsOf(f.kind) ?? 5,
    brick = f.kind === 'brick',
    iron = f.kind === 'iron'
  const color = brick ? '#d7ae7d' : iron ? '#674331' : lake ? '#a47f62' : '#a94126'
  const h = iron ? 3.9 : brick ? 7.3 : 7.9
  const pal = p.palette
  p.block(0, 0, brick ? 21 : 15, brick ? 21 : 15)
  if (!lake && !iron) plinth(p, brick ? 29 : 25, brick ? 29 : 25, 2, 1, true)
  if (iron) {
    p.add('octagon', 0, 0.97, 0, 22, 1.94, 22, '#907654', Math.PI / 8, 'brick')
    p.add('octagon', 0, 1.89, 0, 22.4, 0.23, 22.4, '#9c927e', Math.PI / 8, 'rock')
    p.terrace(22.4, 22.4, 2, 'octagon')
    steps(p, 0, 10.2, 0, 2, 4, 3)
  }
  for (const side of sides)
    for (const j of [-1, 0, 1])
      tree(
        p,
        side * 18,
        14 * j,
        p.rand(9, 15),
        brick ? 'pine' : 'round',
        lake ? peakHeight(side * 18, 14 * j) - 4.6 : 0,
      )
  if (brick && f.id === 'dayan' && p.city.extent) {
    // Keep the same support and collision footprint in the headless plan.
    // The detailed casing is a separate pickable architectural mesh.
    const { x, y, z, s } = p.base
    p.skyline.raise(
      x - 10.55 * s,
      z - 10.55 * s,
      x + 10.55 * s,
      z + 10.55 * s,
      y + (n * h + 8.59) * s,
    )
    pagodaBody(p, n, h)
    return
  }
  for (let i = 0; i < n; i++) {
    const k = 1 - ((lake ? 0.38 : 0.57) * i) / n,
      w = (iron ? 14 : brick ? 21 : 15) * k,
      y = i * h + 2
    p.at(0, y, 0, 0, 1, () => {
      if (brick) {
        p.box(0, h * 0.49, 0, w, h * 0.99, w, '#be9f79', 0, 'brick')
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
        const height = i === n - 1 ? h * 0.83 : h
        p.add(
          'octagon',
          0,
          height * 0.5,
          0,
          w,
          height,
          w,
          color,
          Math.PI / 8,
          iron ? 'iron' : 'brick',
        )
        p.add(
          'octagon',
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
          'octagon',
          0,
          h * 0.68,
          0,
          w * (iron ? 1.43 : 1.2),
          0.24,
          w * (iron ? 1.43 : 1.2),
          iron ? '#714432' : '#60301d',
          Math.PI / 8,
          iron ? 'iron' : 'timber',
        )
        if (!iron) towerWoodwork(p, w, h, i === 0, i === n - 1)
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
              if (i > 0 && i < n - 1) lamp(p, 0, h * 0.51, w * 0.565, 0.58)
            }
          })
      }
    })
  }
  const Y = n * h + 2 + (brick ? 0 : h * 0.396)
  p.add('spire', 0, Y + 3.2, 0, brick ? 5 : 2.21, 7, brick ? 5 : 2.21, '#ae7e39', 0, 'bronze')
  for (let j = 0; j < 5; j++) p.post(0, Y + 1.05 + j * 0.68, 0, (6 - j) * 0.52, 0.32, '#935833')
  p.add('ball', 0, Y + 6.59, 0, 1.24, 1.5, 1.24, '#ca984a', 0, 'bronze')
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
    p.add('rotunda', 0, y + 1.16, 0, r * 2, 10 - j * 1.5, r * 2, pal.roof, 0, 'tile')
    for (let i = 0; i < 36; i++)
      p.at(0, y, 0, (i * TAU) / 36, 1, () => p.box(0, -0.2, r * 0.87, 0.36, 1.24, 1.13, pal.gold))
  }
  p.add('ball', 0, 34.17, 0, 2.43, 3.28, 2.43, pal.gold)
  p.add('spire', 0, 36, 0, 1.48, 3.33, 1.48, pal.gold)
}
function bridge(p: Pen, f: Site) {
  if (p.city.extent && f.id === 'zhuque' && f.kind === 'five') return zhuqueBridges(p, f)
  if (p.city.extent && f.id === 'yudao') {
    for (const [offset, w] of [
      [-128, 6.85],
      [0, 17],
      [129, 6.85],
    ]) {
      p.at(offset, 0, 0, 0, 1, () => {
        const b = p.base
        p.ground.bridges.push({
          x: b.x,
          z: b.z,
          width: w * b.s,
          len: 6.8 * b.s,
          angle: b.a,
          high: () => b.y + 0.391 * b.s,
        })
        imperialApproach(p, w, offset === -128)
        p.box(0, 0.207, 0, w, 0.282, 6.81, '#82725c', 0, 'brick')
        const n = Math.round(w / 0.81)
        for (let j = 0; j < n; j++)
          p.box(
            w * ((j + 0.5) / n - 0.5),
            0.363,
            0,
            w / n - 0.013,
            0.069,
            6.84,
            '#a18f77',
            0,
            'stone',
          )
        for (const dir of sides) {
          p.box(0, 0.122, dir * 2.18, w, 0.41, 0.76, '#735741', 0, 'brick')
          p.box(dir * (w / 2 - 0.14), 0.473, 0, 0.241, 0.191, 6.79, '#786650', 0, 'stone')
          p.at(dir * (w / 2 - 0.158), 0.517, 0, 0, 1, () =>
            balustrade(p, 0, 0, 0, 6.74, Math.PI / 2),
          )
        }
      })
    }
    return
  }
  const isArch = f.kind === 'bow',
    multi = f.kind === 'five' || f.kind === 'seven',
    stone = f.kind === 'stone' || (multi && p.city.theme === 'capital'),
    pal = p.palette
  for (const i of f.kind === 'seven' ? [-3, -2, -1, 0, 1, 2, 3] : multi ? [-2, -1, 0, 1, 2] : [0]) {
    const width = multi ? (i === 0 ? 12 : 8) : stone ? 24 : 12,
      length = multi ? 28 : stone ? 51 : 55
    const h = (v: number) => 0.25 + (1 - v * v * 4) * (isArch ? 8 : multi ? 1.5 : 2.85)
    const color = stone ? '#cebca3' : '#975e41',
      post = stone ? pal.stone : isArch ? '#7f3923' : '#833b24'
    p.at(i * 17 * (Math.abs(i) === 3 ? 1.23 : 1), 0, 0, 0, 1, () => {
      const b = p.base
      p.ground.bridges.push({
        x: b.x,
        z: b.z,
        angle: b.a,
        width: width * b.s,
        len: length * b.s,
        high: (t) => b.y + (h(t) + 0.27) * b.s,
      })
      if (isArch) {
        timberArch(p, length, h)
        if (p.city.id === 'bianjing' && f.id === 'hongqiao') {
          p.infill = true
          bridgeMarket(p, length, h)
          p.infill = false
        }
      }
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
          stone ? 'slab' : 'plank',
          -Math.atan2(Y - y, d),
        )
        for (const side of sides) {
          const x = side * (width / 2 - 0.17)
          p.line([x, y + 1.61, z], [x, Y + 1.61, Z], 0.24, post)
          p.line([x, y + 0.79, z], [x, Y + 0.79, Z], 0.16, post)
          if (j % 2 === 0) {
            p.post(x, y + 0.92, z, 0.28, 1.98, post)
            p.add('leaf', x, y + 1.94, z, 0.46, 0.51, 0.46, stone ? pal.stone : pal.gold)
            if (isArch && j % 12 === 2) {
              p.post(x, y + 2.41, z, 0.115, 4.38, pal.wood)
              lamp(p, x, y + 3.65, z, 0.86)
            }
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
import { waterside } from './tang/shore'
export function sight(p: Pen, f: Site) {
  p.site = f.id
  p.at(f.at[0], p.ground.elevation(...f.at), f.at[1], (f.angle ?? 0) * radians, f.size ?? 1, () => {
    const bays = f.bays ?? baysOf(f.kind) ?? 7
    switch (f.kind) {
      case 'palace':
        palace(p, bays, f.levels ?? 2)
        break
      case 'hall': {
        if (p.city.extent && f.id === 'taiji') {
          plinth(p, 79.5, 42.8, 3.93, 1)
          p.at(0, 3.93, 0, 0, 1, () => hall(p, 57.2, 25.4, 11.1, bays, f.levels ?? 1))
          break
        }
        const taihe = p.city.id === 'beijing' && f.id === 'taihe'
        const h = taihe ? imperialTerrace(p) : 7
        if (!taihe) plinth(p, 82, 49, h, 3)
        p.at(0, h, 0, 0, 1, () => hall(p, 49, 23, 10, bays, f.levels ?? 2))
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
        if (p.city.id === 'linan' && f.id === 'leifeng') leifeng(p, f)
        else pagoda(p, f)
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
        p.box(0, 0.061, 0, 77, 0.065, 73, '#918b76', 0, paving(p.city, p.site))
        p.at(0, 0, -19, 0, 1, () => {
          plinth(p, 43, 19, 2, 1, false)
          const deshou = p.city.id === 'linan' && f.id === 'deshou'
          p.at(0, 2, 0, 0, 1, () =>
            deshou ? hall(p, 27.2, 17.44, 6.18, bays) : hall(p, 29, 12, 7.9, bays),
          )
        })
        for (const s of sides) {
          corridor(p, s * 32, 0, 0, 60, Math.PI / 2)
          for (let j = 0; j < 4; j++)
            tree(p, s * 23, j * 9 - 4, p.rand(8, 13), f.kind === 'garden' ? 'flower' : 'pine')
        }
        if (f.kind === 'garden') {
          const b = p.base
          p.ground.ponds.push(
            Array.from({ length: 48 }, (_, i) => {
              const a = (i * TAU) / 48,
                r = 1 + 0.045 * Math.sin(a * 5)
              const [X, , Z] = p.world(Math.cos(a) * 21.5 * r, 0, 13 + Math.sin(a) * 13 * r)
              return [X, Z]
            }),
          )
          const [X, , Z] = p.world(0, 0, 26)
          p.ground.bridges.push({
            x: X,
            z: Z,
            angle: b.a,
            width: b.s * 3,
            len: b.s * 17,
            high: () => b.y + 0.51 * b.s,
          })
          p.at(0, 0, 13, 0, 1.24, () => p.terrace(10, 10, 0.68))
          for (const s of sides) {
            p.line([s * 1.36, 1.16, 18], [s * 1.36, 1.16, 34], 0.104, p.palette.wood)
            for (let j = 0; j < 6; j++)
              p.post(s * 1.36, 0.755, 18 + j * 3.2, 0.136, 1.02, p.palette.red)
          }
          p.at(0, 0.27, 13, 0, 1.24, () => pavilion(p, 11))
          p.box(0, 0.38, 26, 3, 0.26, 17, p.palette.wood, 0, 'plank')
        } else p.at(0, 0, 28, 0, 1, () => hall(p, 15, 7, 5, 3, 1, p.palette.roof, true))
        break
      }
      case 'pavilion':
        if (p.city.extent && ['qujiang', 'taiye'].includes(f.id)) waterside(p, f)
        else pavilion(p, 16)
        break
      case 'market':
        market(p)
        break
      case 'street':
        if (p.city.id === 'linan' && f.id === 'yujie') {
          p.infill = true
          p.random(9697, () => {
            for (const s of sides)
              for (const j of [4, 5, 7, 8, 9, 10, 11, 12, 13, -6, -7]) {
                const z = j * 10
                const [X, , Z] = p.world(14 * s, 0, z)
                if (!p.ground.wet(X, Z, 4) && !p.ground.onRoute(X, Z, 5))
                  shop(
                    p,
                    14 * s,
                    z,
                    p.rand(8.3, 9.7),
                    p.rand(7.3, 9.2),
                    (-s * Math.PI) / 2,
                    true,
                    p.pick([1, 2, 2, 2]),
                  )
              }
          })
          p.infill = false
        }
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
