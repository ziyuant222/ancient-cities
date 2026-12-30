import type { Pen } from './pen'
import { sides, steps } from './architecture'

// These are silhouettes of outdoor ritual furnishings. Spacing is for a compressed
// forecourt, not an inventory map of objects on the present-day terrace.
function censer(p: Pen, x: number, z: number) {
  const metal = '#435548',
    edge = '#7a805e'
  p.at(x, 0, z, 0, 1, () => {
    p.block(0, 0, 1.12, 1.12)
    p.add('octagon', 0, 0.14, 0, 1.69, 0.28, 1.69, '#bfb6a0', Math.PI / 8, 'rock')
    p.add('round', 0, 0.32, 0, 1.37, 0.14, 1.37, '#9e9d83', 0, 'rock')
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2
      p.line(
        [Math.cos(a) * 0.52, 0.4, Math.sin(a) * 0.52],
        [Math.cos(a) * 0.36, 1.06, Math.sin(a) * 0.36],
        0.147,
        metal,
        'pole',
      )
    }
    p.add('ball', 0, 1.14, 0, 1.42, 1.04, 1.42, metal, 0, 'bronze')
    p.add('round', 0, 1.44, 0, 1.48, 0.14, 1.48, edge, 0, 'bronze')
    p.add('ball', 0, 1.49, 0, 1.22, 0.68, 1.22, metal, 0, 'bronze')
    p.add('ball', 0, 1.9, 0, 0.32, 0.32, 0.32, edge, 0, 'bronze')
    for (const a of sides) {
      p.line([a * 0.53, 1.03, 0], [a * 0.96, 1.65, 0], 0.14, metal)
      p.line([a * 0.96, 1.65, 0], [a * 0.82, 1.75, 0], 0.13, edge)
      p.line([a * 0.82, 1.75, 0], [a * 0.69, 1.45, 0], 0.125, metal)
    }
  })
}
function stoneRail(p: Pen, x: number, y: number, z: number, len: number, a = 0) {
  p.at(x, y, z, a, 1, () => {
    const n = Math.ceil(len / 2.17),
      step = len / n
    const c = p.palette.stone
    p.box(0, 0.22, 0, len + 0.2, 0.24, 0.38, c, 0, 'rock')
    p.box(0, 0.98, 0, len + 0.2, 0.16, 0.26, c, 0, 'rock')
    for (let j = 0; j <= n; j++) {
      const u = j * step - len / 2
      p.box(u, 0.656, 0, 0.29, 1.17, 0.31, c)
      p.box(u, 1.225, 0, 0.379, 0.13, 0.364, c)
      p.add('ball', u, 1.385, 0, 0.351, 0.421, 0.352, c, 0, 'rock')
      if (j === n) continue
      p.box(u + step * 0.5, 0.613, 0, step - 0.26, 0.57, 0.154, '#c8c1af', 0, 'ashlar')
      p.detail(2, () => {
        p.box(u + step * 0.5, 0.49, 0, step - 0.38, 0.059, 0.188, c)
        for (const t of [-0.24, 0, 0.24]) {
          p.add('ball', u + step * (0.5 + t), 0.694, 0, 0.365, 0.275, 0.24, c, 0, 'rock')
        }
        // Projecting drains under the edge beam, between the carved posts.
        p.add('ball', u, -0.135, 0.39, 0.442, 0.336, 0.86, c, 0, 'rock')
        p.add('ball', u, -0.16, 0.783, 0.225, 0.136, 0.085, '#685e4d', 0, 'rock')
      })
    }
  })
}
export function imperialTerrace(p: Pen) {
  const c = p.palette.stone
  const height = 8.13
  for (let j = 0; j < 3; j++) {
    const w = 82 - 4 * j,
      d = 49 - 4 * j,
      h = height / 3,
      y = j * h
    p.box(0, y + h / 2, 0, w, h, d, '#b9b19f', 0, 'ashlar')
    for (const [u, t, dx] of [
      [0.165, 0.3, 0.66],
      [0.485, 0.22, 0.24],
      [h - 0.43, 0.13, 0.26],
      [h - 0.185, 0.23, 0.7],
      [h - 0.055, 0.14, 0.94],
    ]) {
      p.box(0, y + u, 0, w + dx, t, d + dx, c, 0, 'rock')
    }
    p.box(0, y + h + 0.019, 0, w, 0.026, d, '#c3b9a4', 0, 'stone')
    p.terrace(w, d, y + h)
    for (const side of sides) {
      p.detail(1, () => {
        stoneRail(p, side * 11.56, y + h, d / 2 - 0.04, 12.55)
        const len = w / 2 - 24.96
        stoneRail(p, side * (24.82 + len * 0.5), y + h, d / 2 - 0.04, len)
        stoneRail(p, side * (w / 2 - 0.09), y + h, 0, d - 0.2, (side * Math.PI) / 2)
        stoneRail(p, side * (w / 4 - 0.05), y + h, -d / 2 + 0.09, w / 2 - 0.14, Math.PI)
      })
      if (j === 2) steps(p, side * 21.23, 20.49, 0, height, 6.4, 15.5)
    }
  }
  steps(p, 0, 20.49, 0, height, 10.12, 15.5)
  const slope = Math.atan2(height, 15.5)
  const len = Math.hypot(height, 15.5)
  p.add('cube', 0, height / 2 + 0.13, 28.24, 2.99, 0.32, len, '#cac3b2', 0, 'relief', slope)
  for (const a of sides) {
    p.line([a * 1.5, height + 0.48, 20.49], [a * 1.5, 0.48, 35.99], 0.34, c)
    p.at(0, height, 0, 0, 1, () => {
      for (const x of [6.7, 10.05, 13.32, 16.55, 25.94, 29.02, 32.22, 35.31])
        censer(p, a * x, 18.75)
      censer(p, a * 35.31, 14.98)
    })
  }
  p.shadow(0, 0, 121, 85)
  return height
}
