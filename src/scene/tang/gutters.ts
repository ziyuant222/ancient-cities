import type { Pen } from '../pen'
import { randomSource } from '../geometry'
import { Fixtures } from './fixtures'
import { Surface as S, type Joinery } from './joinery'
import { insideLot, segDistance, type Ground } from '../plan'
import type { Districts } from './districts'

// Interpretive shallow earth shoulders/swales, NOT an extrapolation of the
// surveyed Zhuque trench depth. Gate crossings interrupt both ditch and shade.
export function streetEdgePlan(ground: Ground) {
  const roads = ground.segments.filter((s) => s.kind === 'road' || s.kind === 'avenue')
  const gates: [number, number][] = []
  for (const zone of ground.plan.zones) {
    if (zone.kind !== 'ward') continue
    const [x, z, w, d] = zone.rect
    gates.push([x, z + d / 2], [x + w, z + d / 2])
    if (w > 800) gates.push([x + w / 2, z], [x + w / 2, z + d])
    const shrine = ground.city.sites.find(
      (f) => f.id === 'dayan' && f.at[0] > x && f.at[0] < x + w && f.at[1] > z && f.at[1] < z + d,
    )
    const temple =
      shrine &&
      ground.plan.zones.find(
        (q) =>
          q.kind === 'court' &&
          shrine.at[0] > q.rect[0] &&
          shrine.at[0] < q.rect[0] + q.rect[2] &&
          shrine.at[1] > q.rect[1] &&
          shrine.at[1] < q.rect[1] + q.rect[3],
      )
    if (temple) gates.push([temple.rect[0] + temple.rect[2] / 2, z + d])
  }
  const items: {
    x: number
    z: number
    a: number
    segment: number
    tree: boolean
    height: number
    shade: number
  }[] = []
  for (const road of roads) {
    if (road.w < 35 || road.w === 127 || road.length < 60) continue
    const segment = ground.segments.indexOf(road),
      rng = randomSource(
        ground.city.seed ^
          Math.round(road.a[0] * 71 + road.a[1] * 113 + road.b[0] * 37 + road.b[1] * 19),
      )
    for (let t = 15, step = 0; t < road.length - 15; t += 10, step++)
      for (const sign of [-1, 1]) {
        const offset = sign * (road.w / 2 + 2),
          x = road.a[0] + (road.dx * t + road.dz * offset) / road.length,
          z = road.a[1] + (road.dz * t - road.dx * offset) / road.length,
          height = 8.5 + rng() * 4,
          shade = 0.38 + rng() * 0.38
        if (
          ground.wet(x, z, 3) ||
          ground.inApproach(x, z, 8) ||
          ground.city.sites.some((f) => insideLot(f, x, z, 8)) ||
          gates.some(([X, Z]) => Math.hypot(X - x, Z - z) < 16) ||
          roads.some((r) => r !== road && segDistance(r, x, z) <= r.w / 2 + 9)
        )
          continue
        items.push({
          x,
          z,
          a: Math.atan2(road.dx, road.dz),
          segment,
          tree: road.w < 70 && step % 2 === 0,
          height,
          shade,
        })
      }
  }
  return items
}

export function streetEdges(city: Districts) {
  const p = city.p,
    deck = new Fixtures(p, '')
  for (const it of streetEdgePlan(p.ground)) {
    const road = p.ground.segments[it.segment],
      // Local x points across the shoulder. Plant outward of the shallow swale.
      side = Math.sign((it.x - road.a[0]) * road.dz - (it.z - road.a[1]) * road.dx),
      X = it.x + ((side * road.dz) / road.length) * 2.6,
      Z = it.z - ((side * road.dx) / road.length) * 2.6
    if (
      it.tree &&
      p.ground.height(X, Z) !== null &&
      !p.ground.inApproach(X, Z, 8) &&
      !p.ground.onRoute(X, Z, 3) &&
      !p.city.sites.some((f) => insideLot(f, X, Z, 8))
    )
      city.place('trees', X, Z, it.height * 0.72, it.height, it.height * 0.72, it.a, it.shade)
    deck.stamp(
      '夯土街缘',
      { ...it, y: p.ground.elevation(it.x, it.z) + 0.045 },
      (b) => {
        // A narrow dark earth bed, softly raised earth banks, no stone kerb.
        b.box(0, 0.018, 0, 1.25, 0.045, 10.08, '#71624b', S.Earth)
        for (const side of [-1, 1])
          b.box(side * 0.96, 0.055, 0, 0.72, 0.11, 10.08, '#a38a63', S.Earth)
      },
      2100,
      1,
      1,
      1,
      '#ffffff',
      false,
    )
  }
  deck.finish()
}

// Loose earth and small stones are dressing, never a new obstacle or a claim
// about excavated paving. Seed each road locally so editing another road does
// not reshuffle the rest of the city.
export function roadMargins(ground: Ground) {
  const roads = ground.segments.filter((s) => s.kind === 'road' || s.kind === 'avenue')
  const items: {
    x: number
    z: number
    a: number
    scale: number
    segment: number
    variant: number
  }[] = []
  for (const road of roads) {
    if (road.length < 18 || road.w < 7) continue
    const rng = randomSource(
      ground.city.seed ^
        Math.round(road.a[0] * 71 + road.a[1] * 113 + road.b[0] * 37 + road.b[1] * 19),
    )
    const segment = ground.segments.indexOf(road)
    for (let t = 9; t < road.length - 9; t += 19 + rng() * 19)
      for (const sign of [-1, 1]) {
        const n = sign * (road.w / 2 - 0.65 + rng() * 1.92)
        const x = road.a[0] + (road.dx * t + road.dz * n) / road.length
        const z = road.a[1] + (road.dz * t - road.dx * n) / road.length
        if (
          ground.wet(x, z, 1) ||
          ground.inApproach(x, z, 2) ||
          ground.height(x, z) === null ||
          ground.city.sites.some((f) => insideLot(f, x, z, 2)) ||
          roads.some((r) => r !== road && segDistance(r, x, z) <= r.w / 2 + 3)
        )
          continue
        items.push({
          x,
          z,
          a: Math.atan2(road.dx, road.dz),
          scale: 0.55 + rng() * 0.55,
          segment,
          variant: Math.floor(rng() * 3),
        })
      }
  }
  return items
}

function shoulderStones(p: Pen) {
  const deck = new Fixtures(p, '')
  for (const it of roadMargins(p.ground))
    deck.stamp(
      '路肩散石' + it.variant,
      { ...it, y: p.ground.elevation(it.x, it.z) + 0.066 },
      (b) => {
        const rng = randomSource(719 + it.variant * 211)
        for (let j = 0; j < 9; j++) {
          const x = (rng() - 0.5) * 0.64,
            z = (rng() - 0.5) * 2.4,
            w = 0.034 + rng() * 0.115,
            h = 0.018 + rng() * 0.027
          b.box(
            x,
            h * 0.42,
            z,
            w,
            h,
            w * 0.71,
            j % 3 ? '#97846b' : '#716e5a',
            S.Stone,
            rng() * 3.14,
            0.12,
          )
        }
      },
      115,
      it.scale,
      it.scale,
      it.scale,
      '#ffffff',
      false,
    )
  deck.finish()
}

// Reconstructed from separate observations. A 3 m mouth is typical in
// accounts of the road, the surviving east section is about 0.8 m deep.
// The two reported dimensions do not belong to one surveyed cross-section.
export const channel = { center: 65, from: 487, to: 5418, mouth: 1.5, base: 0.54, depth: 0.8 }
export function hasTrench(p: Pen) {
  return p.ground.segments.some(
    (s) =>
      s.kind === 'avenue' &&
      s.w === 127 &&
      s.a[0] === 0 &&
      s.b[0] === 0 &&
      s.a[1] < channel.from &&
      s.b[1] > channel.to,
  )
}
export function abscissa(p: Pen, x: number, z: number, size: number, n: number) {
  const xs = Array.from({ length: n + 1 }, (_, i) => x + (i * size) / n)
  if (z + size <= channel.from - 40 || z >= channel.to + 40 || !hasTrench(p)) return xs
  const { center, mouth, base } = channel
  for (const sign of [-1, 1]) {
    for (const k of [-mouth - 0.46, -mouth, -base, base, mouth, mouth + 0.46]) {
      const a = (center + k) * sign
      if (a > x && a < x + size) xs.push(a)
    }
  }
  return xs.sort((i, j) => i - j)
}
export function cut(x: number, z: number) {
  const { center, mouth, base, depth, from, to } = channel
  const u = Math.abs(Math.abs(x) - center)
  const w = Math.min(z - from, to - z)
  return w <= 0 || u >= mouth ? 0 : depth * Math.min(1, w / 20, (mouth - u) / (mouth - base))
}

function trestle(b: Joinery) {
  for (let i = -2; i <= 2; i++) {
    b.box(0, -0.028, i * 2.32, 3.21, 0.238, 0.153, '#54341f')
    for (const k of [-1, 1]) {
      b.post(k * 0.79, -0.42, 2.32 * i, 0.226, 0.931, '#503222')
      b.post(k * 0.79, -0.161, 2.32 * i, 0.247, 0.041, '#6b4727', S.Bamboo)
    }
  }
  for (const x of [-1.32, 0, 1.32]) b.box(x, 0.038, 0, 0.22, 0.138, 10.09, '#4c3624')
  for (let k = 0; k < 32; k++) {
    const z = (k - 15.5) * 0.3125
    b.box(
      0,
      0.138,
      z,
      3.914 + 0.039 * Math.sin(k * 12.1),
      0.103,
      0.304,
      k % 3 ? '#826649' : '#7b6044',
      S.Wood,
      0,
      0.004 * Math.cos(k),
    )
    for (const x of [-1.28, 1.28]) b.post(x, 0.191, z, 0.027, 0.008, '#413428')
  }
}

export function avenueside(p: Pen) {
  if (!hasTrench(p)) return
  const deck = new Fixtures(p, ''),
    { from, to, center } = channel
  const breaks: number[] = []
  for (const s of p.ground.segments) {
    if (s.dz !== 0 || Math.abs(s.dx) < 170 || !['avenue', 'road'].includes(s.kind)) continue
    if (Math.min(s.a[0], s.b[0]) > 0 || Math.max(s.a[0], s.b[0]) < 0) continue
    const z = s.a[1]
    if (z < from + 10 || z > to - 10) continue
    if (!breaks.some((k) => Math.abs(k - z) < 18)) breaks.push(z)
  }
  breaks.sort((a, b) => a - b)
  for (const sign of [-1, 1]) {
    const x = center * sign
    let prior = from
    for (const z of [...breaks, to + 5]) {
      const stop = z - 5
      p.ground.collision(x, (prior + stop) / 2, 2.46, stop - prior, 0, p.ground.elevation(x, prior))
      if (z >= to) break
      const y = p.ground.elevation(x, z)
      deck.stamp('路沟栈桥', { x, y, z, a: 0 }, trestle, 371)
      p.ground.bridges.push({
        x,
        z,
        angle: Math.PI / 2,
        len: 3.93,
        width: 10,
        high: () => y + 0.221,
      })
      prior = z + 5
    }
  }
  if (!p.textures) return
  deck.finish()
}

// Small tufts follow the earth, with clumps at changes in ground moisture.
// All placements are seeded independently of the houses and traffic routes.
export function verges(p: Pen) {
  if (!p.textures) return
  shoulderStones(p)
  const rng = randomSource(44913)
  const colors = ['#7b7a3a', '#686b32', '#949052', '#a78d41', '#686742', '#a69c57']
  const bunch = (x: number, z: number, k: number, y = p.ground.elevation(x, z)) => {
    const h = k * (0.71 + rng() * 0.74),
      w = (0.33 + rng() * 0.71) * k * 2.88
    p.add(
      'grass',
      x,
      y + h * 0.47,
      z,
      w,
      h,
      w,
      colors[Math.floor(rng() * colors.length)],
      rng() * Math.PI,
      'grass',
    )
  }
  p.detail(1, () => {
    if (hasTrench(p))
      for (let s = -1; s <= 1; s += 2)
        for (let t = channel.from; t < channel.to; t += rng() * 3.7 + 0.608) {
          if (p.ground.bridges.some((b) => b.x === s * 65 && Math.abs(b.z - t) < 6)) continue
          if (p.ground.wet(s * 65, t)) continue
          const x = s * 65 + (rng() > 0.5 ? 1 : -1) * (1.63 + rng() * 0.381)
          const k = 0.116 + rng() * 0.399
          for (let i = 0; i < 5; i++) bunch(x + (rng() - 0.5) * 0.52, t + rng() * 1.31, k)
        }
    for (const lake of [...p.ground.plan.lakes, ...p.ground.ponds]) {
      for (let i = 0; i < lake.length; i++) {
        const [x, z] = lake[i],
          [X, Z] = lake[(i + 1) % lake.length],
          len = Math.hypot(X - x, Z - z)
        for (let t = 0; t < len; t += 0.551 + rng() * 0.831) {
          if (rng() < 0.173) continue
          const xx = x + ((X - x) * t) / len,
            zz = z + ((Z - z) * t) / len
          const h = 0.167 + 0.487 * rng() + 0.241 * Math.sin(t * 0.319)
          for (let j = 0; j < 6; j++)
            bunch(xx + (rng() - 0.5) * 2.41, zz + (rng() - 0.5) * 2.41, Math.max(0.18, h))
        }
      }
    }
    for (const { a, dx, dz, length, w } of p.ground.streams)
      for (const sign of [-1, 1]) {
        if (w < 6) continue
        for (let t = 0; t < length; t += 0.356 + rng() * 1.34) {
          const n = (w * 0.5 + 0.32) * sign,
            X = a[0] + (dx * t + dz * n) / length,
            Z = a[1] + (dz * t - dx * n) / length
          if (Math.abs(X) < 46 || p.ground.inApproach(X, Z, 0.5)) continue
          for (let j = 0; j < 5; j++)
            bunch(X + (rng() - 0.5) * 0.769, Z + (rng() - 0.5) * 0.891, 0.142 + 0.473 * rng())
        }
      }
  })
}
