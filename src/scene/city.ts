import { buildCapital } from './tang/capital'
import { groves } from './land'
import { shore } from './shore'
import { cityWall, wayFinish } from './craft'
import type { Pen } from './pen'
import { sides, roof, hall, pavilion, lamp } from './architecture'
import { sight } from './sights'
import { insideLot } from './plan'
import { radians, randomSource, tint } from './geometry'
import { shop, tree } from './life'
import { revision } from '../validate.mjs'

function walls(p: Pen) {
  const pal = p.palette
  for (const { a, dx, dz, length, w, kind } of p.ground.segments) {
    if (kind !== 'wall') continue
    const n = Math.ceil(length / 4),
      step = length / n,
      angle = Math.atan2(-dz, dx),
      H = w * 1.2
    for (let j = 0; j < n; j++) {
      const t = (j + 0.5) / n,
        x = a[0] + t * dx,
        z = a[1] + t * dz
      if (
        p.city.sites.some(
          (f) =>
            ['gate', 'watergate'].includes(f.kind) &&
            insideLot(f, x, z, -Math.min(6, (f.size ?? 1) * 6)),
        )
      )
        continue
      if (
        p.ground.wet(x, z) ||
        p.ground.segments.some(
          (h) =>
            h.kind === 'avenue' &&
            Math.abs((x - h.a[0]) * h.dz - (z - h.a[1]) * h.dx) / h.length <
              Math.min(18, h.w * 0.49) &&
            (x - h.a[0]) * h.dx + (z - h.a[1]) * h.dz >= 0 &&
            (x - h.a[0]) * h.dx + (z - h.a[1]) * h.dz < h.length * h.length,
        )
      )
        continue
      p.at(x, 0, z, angle, 1, () => {
        p.box(
          0,
          H * 0.5,
          0,
          step + 0.01,
          H,
          w,
          p.city.theme === 'capital' ? '#726e64' : '#ae8b61',
          0,
          cityWall(p.city),
        )
        p.block(0, 0, step, w)
        p.box(0, H, 0, step + 0.03, 0.46, w + 0.44, pal.tiles[1])
        if (j % 2 === 0 || p.city.theme === 'capital') {
          p.box(
            0,
            H + 0.57,
            w * 0.42,
            step * 0.61,
            0.89,
            0.52,
            p.city.theme === 'capital' ? '#726e64' : '#ae8b61',
            0,
            cityWall(p.city),
          )
          p.box(
            0,
            H + 0.57,
            -w * 0.42,
            step * 0.61,
            0.89,
            0.52,
            p.city.theme === 'capital' ? '#726e64' : '#ae8b61',
            0,
            cityWall(p.city),
          )
        }
        if (j === 0 && length > 71 && w >= 4) p.at(0, H, 0, 0, 0.81, () => pavilion(p, 11))
      })
    }
  }
}
function ways(p: Pen) {
  const pal = p.palette
  for (const { a, dx, dz, length, w, kind } of p.ground.segments) {
    const x = a[0] + dx / 2,
      z = a[1] + dz / 2,
      angle = Math.atan2(dx, dz)
    if (kind === 'wall') continue
    if (kind === 'river' || kind === 'moat') {
      p.at(x, 0, z, angle, 1, () => {
        for (const side of sides) {
          const n = Math.ceil(length / 8)
          for (let j = 0; j < n; j++) {
            const u = side * (w / 2 + 0.27),
              v = ((j + 0.5 - n / 2) * length) / n
            const [X, , Z] = p.world(u, 0, v)
            if (p.city.sites.some((f) => insideLot(f, X, Z, 0)) || p.ground.wet(X, Z)) continue
            p.box(u, 0.24, v, 0.59, 0.55, length / n, '#928674')
            if (j % 4 === 1) p.box(u, 0.58, v, 0.42, 0.82, 0.42, '#746147')
            if (j % 3 === 0 && kind === 'river') tree(p, u + side * 2.3, v, p.rand(6, 11), 'willow')
          }
        }
      })
      continue
    }
    const path = kind === 'causeway',
      avenue = kind === 'avenue'
    p.at(x, 0, z, angle, 1, () => {
      const y = path ? 0.38 : avenue ? 0.052 : 0.032
      if (path) {
        const b = p.base
        p.ground.bridges.push({ x, z, width: w, len: length, angle: b.a, high: () => 0.49 })
      }
      // Leave open water below the six Su Causeway bridges.
      const parts: [number, number][] = []
      let edge = -length / 2
      if (path) {
        const gaps = p.ground.bridges
          .filter(
            (r) =>
              r.len < length &&
              Math.abs((r.x - x) * Math.cos(angle) - (r.z - z) * Math.sin(angle)) < w * 0.5,
          )
          .map((r) => ({
            mid: (r.x - x) * Math.sin(angle) + (r.z - z) * Math.cos(angle),
            span: r.len * 0.44,
          }))
          .filter(({ mid }) => Math.abs(mid) < length * 0.5)
          .sort((a, b) => a.mid - b.mid)
        for (const { mid, span } of gaps) {
          if (mid - span > edge) parts.push([edge, mid - span])
          edge = Math.max(edge, mid + span)
        }
      }
      if (edge < length / 2) parts.push([edge, length / 2])
      for (const [a, b] of parts)
        p.box(
          0,
          y,
          (a + b) / 2,
          w,
          path ? 0.2 : 0.032,
          b - a,
          avenue && p.city.theme === 'lake' ? '#99968b' : pal.road,
          0,
          wayFinish(p.city, avenue, path),
        )
      if (avenue && p.city.id === 'linan') {
        // A narrow staggered brick strip along each side, distinct from the
        // decorative cross-laid panels on the palace grounds.
        for (const side of sides) {
          p.box(side * (w * 0.5 - 1.934), 0.081, 0, 3.75, 0.024, length, '#8b7765', 0, 'laneBrick')
          p.box(side * (w * 0.5 - 3.82), 0.088, 0, 0.134, 0.03, length, '#817663', 0, 'slab')
        }
      }
      if (avenue && p.city.id === 'beijing') {
        // The court precinct has a stone ceremonial path within the brick-paved forecourt.
        const lo = Math.max(-length / 2, -194 - z),
          hi = Math.min(length / 2, 84 - z)
        if (hi > lo) {
          p.box(0, 0.085, (lo + hi) * 0.5, w, 0.014, hi - lo, '#938b80', 0, 'stone')
          p.box(0, 0.101, (lo + hi) * 0.5, 6, 0.019, hi - lo, '#b9b4a6', 0, 'slab')
        }
      }
      for (const side of sides) {
        if (avenue || path) {
          for (const [a, b] of parts)
            p.box(
              (w * 0.5 - 0.5) * side,
              y + (path ? 0.102 : 0.015),
              (a + b) / 2,
              path ? 1 : w * 0.1,
              0.035,
              b - a,
              tint(pal.road, 0.86),
              0,
              'dust',
            )
          for (let j = -length * 0.5 + 7; j < length * 0.5; j += path ? 10 : 16) {
            if (path && !parts.some(([a, b]) => j > a + 1 && j < b - 1)) continue
            const u = side * (w / 2 - (path ? 0.6 : 1.8))
            const [X, , Z] = p.world(u, 0, j)
            if (p.city.sites.some((f) => insideLot(f, X, Z, 2)) || (!path && p.ground.wet(X, Z)))
              continue
            if (
              (p.city.theme === 'capital' && Math.abs(Z) < 142) ||
              (p.city.id === 'changan' && Z < -190)
            )
              continue
            tree(p, u, j, p.rand(6, 11), path ? p.pick(['willow', 'flower']) : 'round', y + 0.02)
            if (!path && p.rand() < 0.48)
              p.detail(1, () => {
                p.post(u, 2.25, j + 4, 0.18, 4.5, pal.wood)
                p.box(u - side * 0.49, 4.3, j + 4, 1.46, 0.13, 0.14, pal.wood)
                lamp(p, u - side, 3.38, j + 4, 0.82)
              })
          }
        }
      }
    })
  }
}
function suburbs(p: Pen) {
  for (const {
    kind,
    rect: [x, z, w, d],
  } of p.ground.plan.zones) {
    // Keep unrelated neighborhoods stable when an adjacent lot is edited.
    p.rng = randomSource(parseInt(revision([p.city.seed, kind, x, z, w, d]), 36))
    if (kind === 'forest' || kind === 'park' || kind === 'garden') {
      const count = Math.ceil((w * d) / (kind === 'forest' ? 109 : 161))
      for (let i = 0; i < count; i++) {
        const X = x + p.rand(0, w),
          Z = z + p.rand(0, d)
        if (!p.ground.busy(X, Z, 1))
          tree(
            p,
            X,
            Z,
            p.rand(5, 14),
            kind === 'garden' && p.rand() > 0.6 ? 'flower' : p.rand() < 0.18 ? 'pine' : 'round',
          )
      }
      if (kind === 'garden' && !p.ground.busy(x + w / 2, z + d / 2, 7))
        p.at(x + w / 2, 0, z + d / 2, 0, 1, () => pavilion(p, 14))
      continue
    }
    if (kind === 'court' || kind === 'plaza') {
      p.box(
        x + w / 2,
        0.018,
        z + d / 2,
        w,
        0.034,
        d,
        p.city.theme === 'capital' ? '#938b80' : '#b49f82',
        0,
        p.city.theme === 'capital' ? 'stone' : 'dust',
      )
      if (kind === 'court') {
        const cols = Math.floor(w / 48),
          rows = Math.floor(d / 51)
        for (let i = 0; i < cols; i++)
          for (let j = 0; j < rows; j++) {
            const X = x + ((i + 0.5) * w) / cols,
              Z = z + ((j + 0.5) * d) / rows
            if (!p.ground.busy(X, Z, 20)) p.at(X, 0, Z, 0, 1, () => hall(p, 26, 12, 6, 5))
          }
        for (let i = 0; i < d; i += 11)
          for (const X of [x + 8, x + w - 8])
            if (!p.ground.busy(X, z + i, 2)) tree(p, X, z + i, p.rand(6, 11), 'pine')
      }
      continue
    }
    const ward = kind === 'ward',
      market = kind === 'bazaar'
    if (ward) {
      for (const s of sides) {
        for (const a of [0, Math.PI / 2]) {
          const len = a === 0 ? w : d
          for (let j = -len / 2 + 2; j < len / 2; j += 4) {
            const X = x + w / 2 + (a ? (s * w) / 2 : j),
              Z = z + d / 2 + (a ? j : (s * d) / 2)
            if (p.ground.busy(X, Z, 1.1) || Math.abs(j) < 3) continue
            p.box(X, 1.24, Z, 4, 2.5, 0.76, '#b99a71', a, 'rammed')
            p.block(X, Z, 4, 0.76, a)
            p.box(X, 2.56, Z, 4, 0.29, 1.04, '#77715b', a)
          }
        }
      }
    }
    const cols = Math.max(1, Math.floor(w / (market ? 12.4 : 18))),
      rows = Math.max(1, Math.floor(d / (market ? 14.1 : 17.5)))
    const W = w / cols,
      D = d / rows
    for (let i = 0; i < cols; i++)
      for (let j = 0; j < rows; j++) {
        const X = x + W * (i + 0.5) + p.rand(-1, 1),
          Z = z + D * (j + 0.5) + p.rand(-1, 1)
        const wide = Math.min(W * 0.82, 15),
          deep = Math.min(D * 0.64, 10)
        if (
          p.ground.busy(X, Z, Math.max(wide, deep) * 0.52) ||
          [1, -1].some(
            (s) =>
              p.ground.wet(X + wide * 0.5 * s, Z + deep * 0.5) ||
              p.ground.wet(X + wide * 0.5 * s, Z - deep * 0.5),
          )
        )
          continue
        const count = p.rand()
        if (count < 0.14) {
          tree(p, X, Z, p.rand(5, 13))
          if (!market) tree(p, X + 4, Z + 3, p.rand(6, 9))
          continue
        }
        const a = market ? (j % 2 ? Math.PI : 0) : i % 4 === 2 && j % 3 !== 0 ? Math.PI / 2 : 0
        shop(
          p,
          X,
          Z,
          wide * p.rand(0.83, 1.06),
          deep * p.rand(0.8, 1),
          a,
          market,
          p.rand() < (market ? 0.46 : 0.13) ? 2 : 1,
        )
        if (p.rand() < 0.53) tree(p, X - W * 0.44, Z + D * 0.33, p.rand(5.8, 10.4))
      }
  }
}
export function buildCity(p: Pen) {
  if (p.city.extent) return buildCapital(p)
  p.box(0, -1.5, 0, 4000, 3, 4000, p.palette.earth, 0, 'turf')
  for (const s of p.city.sites) {
    const seed = parseInt(revision([p.city.seed, s.id]), 36)
    p.random(seed, () => sight(p, s))
  }
  p.rng = randomSource(p.city.seed)
  ways(p)
  p.rng = randomSource(p.city.seed + 1)
  walls(p)
  p.infill = true
  suburbs(p)
  shore(p)
  groves(p)
  p.infill = false
  p.finish()
}
