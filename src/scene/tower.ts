import type { Pen } from './pen'
import { sides } from './architecture'

// One rotated bay for each face of the octagonal masonry core.
// Balcony framing, rail and bracket details are interpretive, not surveyed.
export function towerWoodwork(p: Pen, w: number, h: number, first: boolean, top: boolean) {
  const frame = '#793421',
    trim = '#ad643c',
    wood = p.palette.wood
  if (!first) {
    p.add('octagon', 0, -0.148, 0, w * 1.236, 0.278, w * 1.236, wood, Math.PI / 8, 'plank')
    p.add('octagon', 0, -0.375, 0, w * 1.139, 0.267, w * 1.139, frame, Math.PI / 8, 'lacquer')
  }
  const eave = 0.672 * w,
    depth = 0.505 * w,
    edge = 0.552 * w
  const railWidth = edge * Math.tan(Math.PI / 8) * 2
  for (let k = 0; k < 8; k++)
    p.at(0, 0, 0, (k * Math.PI) / 4, 1, () => {
      p.box(0, h * 0.648, depth, depth * 0.836, 0.444, 0.52, frame, 0, 'lacquer')
      p.box(0, h * 0.683, eave, eave * 0.846, 0.203, 0.23, wood)
      p.box(0, h * 0.645, eave, eave * 0.835, 0.12, 0.198, frame, 0, 'lacquer')
      for (const u of [-1, 0, 1]) {
        const x = (u - 0.5) * depth * 0.274
        p.post(x, h * 0.319, depth, 0.275, h * 0.638, frame)
        p.detail(1, () => {
          p.box(x, h * 0.577, depth, 0.44, 0.318, 0.65, trim, 0, 'lacquer')
          p.box(x, h * 0.59, depth + 0.18, 0.98, 0.196, 0.36, frame, 0, 'lacquer')
          p.box(x, h * 0.61, depth + 0.47, 0.34, 0.209, 0.96, p.palette.beam)
          for (const side of sides)
            p.box(x + side * 0.35, h * 0.62, depth + 0.22, 0.24, 0.24, 0.36, trim, 0, 'lacquer')
        })
      }
      p.detail(1, () => {
        const count = Math.ceil((eave * 0.82) / 0.372)
        for (let i = 0; i < count; i++) {
          const t = (i + 0.5) / count - 0.5
          p.line(
            [t * depth * 0.824, h * 0.655, depth],
            [t * eave * 0.824, h * 0.668, eave],
            0.107,
            wood,
          )
        }
        // Rise along the meeting line between adjacent roof faces.
        const rise = h * (top ? 0.75 : 0.47)
        const hip = (v: number): [number, number, number] => [
          eave * 0.414 * (1 - v),
          h * 0.692 + rise * v * (0.6 + 0.4 * v) + 0.071,
          eave * (1 - v),
        ]
        for (let i = 0; i < (top ? 5 : 2); i++)
          p.line(hip(i * 0.2), hip((i + 1) * 0.2), 0.127, '#434344')
        if (first) return
        p.box(0, 1.025, edge, railWidth + 0.13, 0.121, 0.139, frame, 0, 'lacquer')
        p.box(0, 0.295, edge, railWidth + 0.091, 0.104, 0.132, frame, 0, 'lacquer')
        for (let j = 0; j < 6; j++) {
          const x = (j / 6 - 0.5) * railWidth
          p.box(x, 0.543, edge, 0.115, 1.142, 0.123, frame, 0, 'lacquer')
          p.box(x, -0.428, edge * 0.939, 0.18, 0.654, 0.872, wood)
        }
      })
    })
}
