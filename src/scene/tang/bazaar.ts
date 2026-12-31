import type { Pen } from '../pen'
import { Fixtures, shift as at, type Location } from './fixtures'
import { counter, goods, apron, shelf, wheel, cart } from './wares'
import { awning, lantern, fringe, hanging, cord, bannerStore, tones } from './drapery'
import { Surface as S, Joinery } from './joinery'
import { stallLights } from './festival'

export type Shop = {
  x: number
  z: number
  w: number
  h: number
  angle: number
  upper: boolean
  main: boolean
}
export type Extra = Location & {
  pose: 'merchant' | 'patron' | 'talk'
  style: number
  counter?: Location
  trade?: number
}
export const companions = new WeakMap<Pen, Extra[]>()
export const kitchens = new WeakMap<Pen, Location[]>()
const pi = Math.PI,
  half = pi / 2
const pole = '#714725',
  worn = '#513522',
  gold = '#b8833b',
  rope = '#b58d58'
const dyes = ['#fff7ec', '#ede3cd', '#faf7ef', '#e8d5c7', '#e9d8c5']
function quay(b: Joinery) {
  // Timber revetment and a narrow opening, no masonry storm drain.
  b.box(0, 0.072, 0, 8.01, 0.02, 1.24, '#31261e', S.Stone)
  b.box(0, 0.091, 0, 7.99, 0.016, 0.727, '#433e2e', S.Ceramic)
  for (const dir of [-1, 1]) {
    b.box(0, 0.139, dir * 0.522, 8.01, 0.217, 0.158, '#705038', S.Plank)
    for (let j = 0; j < 6; j++) {
      b.box((j - 2.5) * 1.334, 0.14, dir * 0.396, 0.128, 0.279, 0.131, '#48311e')
      b.box((j - 2.5) * 1.334, 0.28, dir * 0.396, 0.128, 0.011, 0.13, '#86694d')
    }
  }
}
function deck(b: Joinery) {
  for (let i = 0; i < 9; i++)
    b.box(
      (i - 4) * 0.212,
      0.241,
      0.047 * Math.sin(i * 32),
      0.204,
      0.078,
      1.551,
      '#7a5939',
      S.Wood,
      0.017 * Math.sin(i * 7),
    )
}
function drainage(p: Pen, d: Fixtures, x: number, y: number, z: number) {
  for (const sign of [-1, 1]) {
    for (let i = -24; i < 24; i++) {
      if (Math.abs(i + 0.5) < 1.45) continue
      const o = { x: x + sign * 8.684, z: z + (i + 0.5) * 8, y, a: half }
      d.stamp('木渠', o, quay, 163)
      if (i % 2 === 0) d.stamp('踏板', at(o, p.rand(-1, 1), 0, 0), deck, 119)
      if (Math.abs(i + 0.5) > 15) continue
      const ew = { x: x + (i + 0.5) * 8, z: z + sign * 8.684, y, a: 0 }
      d.stamp('木渠', ew, quay, 164)
      if (i % 2) d.stamp('踏板', at(ew, p.rand(-1, 1), 0, 0), deck, 119)
    }
  }
  const o = { x, z: z - 8.684, y, a: 0 }
  d.stamp('北溝護岸', o, quay, 182, 2.013, 1, 1)
  for (let j = 0; j < 3; j++) d.stamp('踏板', at(o, (j - 1) * 1.919, 0, 0), deck, 119, 1, 1, 1.115)
}
function light(d: Fixtures, o: Location, k: number, r: number) {
  d.stamp('燈' + k, o, (b) => lantern(b, k), 154, r)
  d.light(o, r * 0.46)
}
function litter(b: Joinery) {
  const rand = () => {
    seed = (1664525 * seed + 1013904223) >>> 0
    return seed / 4294967296
  }
  let seed = 293
  for (let j = 0; j < 78; j++) {
    const x = (rand() - 0.5) * 6.17,
      z = rand() * 2.84
    if (j < 60) {
      b.beam(
        [x, 0.085, z],
        [x + rand() * 0.35 - 0.187, 0.087, z + rand() * 0.3 - 0.159],
        0.007,
        j % 2 ? rope : '#907141',
        S.Bamboo,
        false,
        0.015,
      )
    } else
      b.box(
        x,
        0.077,
        z,
        rand() * 0.076 + 0.032,
        0.049,
        rand() * 0.066 + 0.046,
        j % 2 ? '#7c5f3d' : '#9b8364',
        S.Stone,
        rand() * 6.2,
        rand() * 0.1,
      )
  }
}
function merchandise(
  p: Pen,
  d: Fixtures,
  shop: Shop,
  actors: Extra[],
  steam: Location[],
  lamps: Location[],
  flag: ReturnType<typeof bannerStore>,
) {
  const { x, z, angle: a, w, h, main, upper } = shop,
    origin = { x, z, y: p.ground.elevation(x, z), a }
  const pick = (n: number) => Math.floor(p.rand() * n)
  const dye = pick(10),
    side = p.rand() < 0.5 ? 1 : -1
  const draw = pick(8),
    kind =
      main && Math.abs(z - 876) < 6 && Math.abs(Math.abs(x) - 2955) < 24
        ? Math.abs(x) > 2955
          ? 5
          : 3
        : draw,
    text = kind === 2 && pick(2) ? 9 : kind
  const ratio = h / (upper ? 8.25 : 4.55)
  const color = dyes[pick(5)]
  const shift = p.rand(-0.93, 0.93)
  const high = upper ? 6.01 * ratio : 4.51 * ratio
  const booth = p.rand() < (main ? 0.851 : 0.647)
  if (booth) {
    const tent = at(origin, shift, 0, 3.693)
    d.stamp('篷' + dye, tent, (b) => awning(b, dye), 238, 1, ratio, 1, color)
    for (const s of [-1, 1])
      d.block(at(tent, s * (dye % 3 === 1 ? 2.98 : 2.33), 0, 3.651), 0.081, 0.081, 3.3 * ratio)
  }
  const plank = at(origin, shift, 0, booth ? 7.421 : 5.468)
  const shopkeeper = at(plank, p.rand(-1.28, 0.88), 0.09, -0.934, p.rand(-0.343, 0.317))
  // Reserve only the counter and the two feet of the fabric shade. People
  // can approach the stall and are kept outside the movement corridor.
  d.stamp('案', plank, counter, 111, 1, 1, 1, color)
  d.stamp('货' + kind, plank, (b) => goods(b, kind), 56, 1, 1, 1, color)
  d.block(plank, 3.54, 1.023)
  if (main) lamps.push(at(plank, -1.578, 0.875, -0.282))
  if (main || p.rand() < 0.36) {
    actors.push({ ...shopkeeper, pose: 'merchant', style: kind, counter: plank, trade: kind })
    if (p.rand() < 0.748)
      actors.push({
        ...at(plank, side * p.rand(0.35, 1.41), 0.09, p.rand(0.96, 1.21), pi + p.rand(-0.54, 0.54)),
        pose: 'patron',
        style: pick(24),
        counter: plank,
        trade: kind,
      })
    if (main && p.rand() < 0.43)
      actors.push({
        ...at(plank, -side * p.rand(0.55, 1.48), 0.09, 1.162, pi + p.rand(-0.43, 0.36)),
        pose: 'talk',
        style: pick(24),
        counter: plank,
        trade: kind,
      })
    if (kind === 5) steam.push(at(plank, 0.685, 1.443, 0.032))
  }
  const flanking = at(plank, side * 2.318, 0, booth ? 0.44 : p.rand(-0.45, 1.14))
  const piles = pick(4)
  d.stamp('甕' + piles, flanking, (b) => apron(b, piles), 68, 0.98, 1, 1, color)
  d.block(flanking, 1.18, 1.02)
  d.stamp(
    '幌' + (dye % 5),
    at(origin, side * 3.88, 0, 2.976),
    (b) => hanging(b, dye % 5),
    106,
    1,
    ratio,
    1,
    color,
  )
  const ware = Number(kind === 1 || kind === 6)
  d.stamp(
    '架' + ware,
    at(origin, -side * 3.879, 0, 2.736),
    (b) => shelf(b, ware),
    59,
    1,
    1,
    1,
    color,
  )
  d.stamp('稻草', at(origin, shift, 0, 6.77), litter, 44, 0.78, 1, 1, color, false)
  if (kind === 0 || kind === 3)
    d.stamp('晾' + (dye % 2), at(origin, -1.36, 2.37, 4.04), (b) => fringe(b, dye % 2), 61)
  const exposed = main || p.rand() < 0.637
  if (exposed) {
    const height = upper ? high + p.rand(0.51, 1.324) : p.rand(4.54, 5.269)
    const hang = at(origin, -side * w * 0.343, 0, 4.152)
    const upright = at(hang, 0, 0, 2.757)
    const k = p.rand(0.81, 1.162)
    d.stamp(
      '直竿',
      upright,
      (b) => {
        b.post(0, 0.53, 0, 0.097, 1.066, pole)
        for (const t of [0.22, 0.56, 0.91]) b.post(0, t, 0, 0.112, 0.011, rope, S.Bamboo)
      },
      222,
      1,
      height,
      1,
    )
    d.stamp(
      '挑檐',
      at(upright, 0, height, 0),
      (b) => {
        b.beam([0, 0, -0.28], [0, 0, 1.429], 0.072, pole, S.Wood, true)
        b.beam([0, -0.728, 0], [0, 0, 0.53], 0.048, worn)
        b.post(0, 0.19, 0, 0.089, 0.37, worn)
        b.ball(0, 0.4, 0, 0.142, 0.222, 0.142, gold, S.Brass)
      },
      177,
      1,
      1,
      k,
    )
    flag(at(upright, 0, height - 1.077 * k, 0.707 * k, half), text, k)
    d.block(upright, 0.108, 0.099, height)
  }
  light(d, at(origin, side * 1.983, ratio * 3.006, 4.316), upper ? 0 : 1, p.rand(0.711, 0.982))
  d.light(at(origin, 0, 2, 2.7), 2.5, true)
  if (upper) {
    for (let i = -1; i <= 1; i++) {
      const k = pick(2)
      if (i || main) light(d, at(origin, i * w * 0.34, ratio * 6.608, 4.122), k, 0.973)
      d.light(at(origin, i * 3.58, 5.75, 2.39), 2.01, true)
    }
    if (p.rand() < 0.6)
      d.stamp(
        '晒锦' + dye,
        at(origin, side * 2, 4.55 * ratio, 4.23),
        (b) => {
          b.grid(
            13,
            9,
            (u, v) => [
              (u - 0.5) * 2.384,
              1.001 - v * 1.56,
              0.138 * v + 0.068 * Math.sin(u * 21 + v * 0.8),
            ],
            tones[dye],
            S.Brocade,
          )
          b.box(0, 0.96, 0.096, 2.424, 0.041, 0.058, gold, S.Linen)
        },
        103,
      )
  }
}
function rig(d: Fixtures, x: number, y: number, z: number, h: number, k: number) {
  const o = { x, y: y + h, z, a: 0 }
  const width = 15.28,
    drop = 0.937
  d.stamp('灯索', o, (b) => cord(b, width, drop), 155)
  for (const sign of [-1, 1]) {
    const post = at(o, sign * width * 0.5, -h, 0)
    d.stamp(
      '通天竿',
      post,
      (b) => {
        b.post(0, 3.44, 0, 0.147, 6.84, pole)
        for (let i = 0; i < 6; i++) b.post(0, i * 1.04 + 0.69, 0, 0.178, 0.09, gold, S.Bamboo)
        b.post(0, 6.836, 0, 0.157, 0.21, worn)
        b.ball(0, 7.05, 0, 0.208, 0.313, 0.208, gold, S.Brass)
        b.beam([-0.7, 6.107, 0], [0.7, 6.107, 0], 0.057, worn)
        b.beam([0, 5.46, 0], [0.399, 6.107, 0], 0.048, wood)
        b.beam([0, 5.46, 0], [-0.399, 6.107, 0], 0.048, wood)
      },
      188,
      1,
      h / 6.107,
      1,
    )
    d.block(post, 0.21, 0.21, h + 0.94)
  }
  for (let i = 1; i <= 9; i++) {
    const size = i % 2 === 0 ? 0.687 : i === 5 ? 1.28 : 0.968
    const anchor = at(o, (i / 10 - 0.5) * width, -drop * Math.sin((pi * i) / 10) - 0.567 * size, 0)
    light(d, anchor, (i + k) % 3, size)
  }
  d.pen.skyline.raise(x - 7.82, z - 0.19, x + 7.82, z + 0.19, y + h + 0.34)
}
const wood = '#7c4d2e'
function barrow(d: Fixtures, o: Location, full: boolean) {
  d.stamp('车' + Number(full), o, (b) => cart(b, full), 112)
  for (const sign of [-1, 1]) d.stamp('轮', at(o, sign * 0.693, 0.701, 0), wheel, 89)
  d.block(at(o, 0, 0, 0.91), 1.656, 4.217)
}
export function bazaar(p: Pen, shops: Shop[], west: boolean) {
  const actors = companions.get(p) ?? [],
    steam = kitchens.get(p) ?? []
  companions.set(p, actors)
  kitchens.set(p, steam)
  const x = west ? -2955 : 2955,
    y = p.ground.elevation(x, 844)
  const d = new Fixtures(p, west ? 'xishi' : 'dongshi')
  const flag = p.textures ? bannerStore(p, d) : () => {}
  if (west) {
    const peg = { x: -2947.937, y, z: 879.06, a: 0 }
    d.stamp(
      '缚桩',
      peg,
      (b) => {
        b.post(0, 0.343, 0, 0.122, 0.749, pole)
        b.post(0, 0.598, 0, 0.159, 0.102, gold)
      },
      109,
    )
    d.block(peg, 0.11, 0.11)
    d.block({ x: -2949.274, y, z: 881.69, a: pi - 0.1 }, 0.958, 3.264)
  }
  drainage(p, d, x, y, 844)
  for (const side of [-1, 1]) {
    const o = { x: x + side * 16.63, y, z: 844 + side * 16.57, a: side === 1 ? pi : 0 }
    const k = side < 0 ? 1.17177 : 0.95064
    for (const edge of [0, 1]) {
      const face = at(o, 0, 0, 0, half * edge)
      const distance = edge ? 7.54 : 6.782
      for (let j = 0; j <= 4; j++) {
        const u = (j - 2) * 2.76
        light(d, at(face, u, 8.187 * k, distance), j % 2, 1.056)
        if (j !== 2) light(d, at(face, u, 3.728 * k, distance + 0.117), 1, 0.877)
        d.light(at(face, u, 2.959 * k, distance - 1), 2.24, true)
      }
      const sign = at(face, 3.71, 6.87 * k, distance + 1.159, 0)
      flag(sign, side === -1 ? 9 : 10, 1.178)
      d.stamp(
        '角楼幡架',
        at(sign, 0, 1.307, 0),
        (b) => {
          b.beam([0, 0, 0.283], [0, 0, -2.051], 0.087, pole, S.Wood, true)
          b.beam([0, 0.019, -0.2], [0, -0.838, -1.32], 0.066, pole)
        },
        127,
      )
      const tavern = at(face, -1.69, 0, distance + 0.49)
      d.stamp('案', tavern, counter, 111)
      d.stamp('货2', tavern, (b) => goods(b, 2), 56)
      d.block(tavern, 3.48, 0.971)
      actors.push(
        {
          ...at(tavern, 0.934, 0.1, 1.247, pi - 0.51),
          style: 3,
          pose: 'talk',
          counter: tavern,
          trade: 2,
        },
        {
          ...at(tavern, -0.61, 0.1, 0.966, pi + 0.096),
          style: 9,
          pose: 'patron',
          counter: tavern,
          trade: 2,
        },
      )
    }
  }
  const lamps: Location[] = []
  for (const s of shops) merchandise(p, d, s, actors, steam, lamps, flag)
  if (p.textures) stallLights(d, lamps)
  for (const [j, z] of [737, 793.2, 819.1, 870.6, 913.4, 951, 1024].entries())
    rig(d, x, y, z, 5.9 + 0.73 * Math.sin(j * 4.66), j)
  for (const [j, [dx, z, a]] of [
    [-5.57, 887, 0.047],
    [5.86, 865, 3.18],
    [-6.06, 820, 2.96],
    [6.631, 837.4, 1.179],
    [-5.75, 954, -0.128],
    [5.89, 787, 0.137],
  ].entries()) {
    const o = { x: x + dx, z, y, a }
    barrow(d, o, j % 3 !== 1)
    actors.push({ ...at(o, -1.16, 0.09, 0.27, 1.2), pose: 'talk', style: j })
  }
  if (p.textures) d.finish()
}
