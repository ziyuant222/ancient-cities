import type { Pen } from './pen'
import { tree } from './life'
import { insideLot } from './plan'

/** Populate the edge of each lake using its drawn shoreline. Leave the paths,
 * boat routes and the causeway clear. Everything here is illustrative. */
export function shore(p: Pen) {
  for (const [j, loop] of p.ground.plan.lakes.entries())
    p.random(p.city.seed * 19 + j * 511, () => {
      for (let i = 0; i < loop.length; i++) {
        const [a, b] = loop[i],
          [c, d] = loop[(i + 1) % loop.length]
        const length = Math.hypot(c - a, d - b)
        if (length < 0.02) continue
        const N = Math.ceil(length / 1.04)
        let u = (d - b) / length,
          v = (a - c) / length
        if (p.ground.wet((a + c) * 0.5 + u, (b + d) * 0.5 + v)) {
          u = -u
          v = -v
        }
        for (let k = 0; k < N; k++) {
          const t = (k + p.rand(0, 0.87)) / N
          const x = a + t * (c - a),
            z = b + t * (d - b)
          if (
            p.ground.segments.some(
              (s) =>
                s.kind === 'causeway' &&
                Math.abs((x - s.a[0]) * s.dz - (z - s.a[1]) * s.dx) / s.length < s.w * 0.76,
            )
          )
            continue
          if (p.ground.inApproach(x, z, 2.1) || p.ground.onRoute(x, z, 2.1)) continue
          const patch =
            0.5 + 0.25 * Math.sin(x * 0.143 + z * 0.33) + 0.25 * Math.sin(x * 0.512 - z * 0.128)
          if (p.rand() < 0.465) {
            const r = p.rand(0.36, 1.64)
            p.add(
              'crown',
              x + u * 0.22,
              0.04,
              z + v * 0.22,
              r * 1.32,
              r * p.rand(0.29, 0.661),
              r,
              p.pick(['#61604b', '#625748', '#75685a', '#5e584d']),
              p.rand(0, 6.3),
              'rock',
            )
          }
          if (patch > 0.275)
            p.detail(1, () => {
              for (let q = 0; q < 3; q++) {
                const off = p.rand(-0.62, 1.27)
                const h = p.rand(1.73, 3.74) * patch
                p.add(
                  'grass',
                  x + off * u + v * 0.6 * q,
                  0.112 + h * 0.401,
                  z + off * v - u * 0.6 * q,
                  1.372,
                  h,
                  1.326,
                  p.pick(['#a99c4c', '#879651', '#676b35', '#818343', '#595f30']),
                  p.rand(0, 6.3),
                  'grass',
                )
              }
              if (patch > 0.702) {
                const r = p.rand(1.31, 3.13)
                p.add(
                  'leaves',
                  x + u * 1.29,
                  r * 0.354,
                  z + v * 1.29,
                  r,
                  r * 0.78,
                  r,
                  p.pick(['#879740', '#475332', '#678044']),
                  p.rand(0, 6),
                  'leaves',
                )
              }
            })
          if (k % 8 === 3 && patch > 0.21) {
            const off = p.rand(2.61, 5.07)
            const X = x + off * u,
              Z = z + off * v
            if (!p.ground.busy(X, Z, 3) && !p.city.sites.some((s) => insideLot(s, X, Z, 6)))
              tree(p, X, Z, p.rand(6.4, 13.1), p.rand() > 0.55 ? 'willow' : 'round')
          }
        }
      }
    })
}
