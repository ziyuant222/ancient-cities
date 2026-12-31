import * as T from 'three'
import { randomSource } from '../geometry'
import type { Uniforms } from '../surfaces'
import { foliageMaterial } from '../woods'

// A bounded twig mask avoids the hard rectangular cut where the shared sprig
// used to reach a card's texture edge. The actual map also serves shadow depth;
// a fragment-only fade would leave rectangular shadows behind.
function twigMask(needles: boolean) {
  const size = 256,
    data = new Uint8Array(size * size * 4),
    rng = randomSource(needles ? 735192 : 735193)
  const ellipse = (
    x: number,
    y: number,
    angle: number,
    length: number,
    width: number,
    value: number,
  ) => {
    const sn = Math.sin(angle),
      cs = Math.cos(angle),
      reach = Math.ceil(Math.max(length, width) + 1)
    for (let Y = Math.max(0, Math.floor(y - reach)); Y <= Math.min(size - 1, y + reach); Y++)
      for (let X = Math.max(0, Math.floor(x - reach)); X <= Math.min(size - 1, x + reach); X++) {
        const dx = X + 0.5 - x,
          dy = Y + 0.5 - y,
          u = (dx * cs + dy * sn) / length,
          v = (-dx * sn + dy * cs) / width,
          coverage = Math.min(1, Math.max(0, (1 - u * u - v * v) * 3))
        if (!coverage) continue
        // DataTexture does not flip its rows like CanvasTexture does.
        const k = ((size - 1 - Y) * size + X) * 4
        data[k] = data[k + 1] = data[k + 2] = Math.max(data[k], value)
        data[k + 3] = Math.max(data[k + 3], Math.round(coverage * 255))
      }
  }
  const fork = (x: number, y: number, angle: number, length: number, depth: number) => {
    const X = x + Math.sin(angle) * length,
      Y = y - Math.cos(angle) * length
    ellipse(
      (x + X) * 0.5,
      (y + Y) * 0.5,
      angle - Math.PI / 2,
      length * 0.54,
      0.45 + depth * 0.14,
      110,
    )
    if (depth < 3)
      for (let i = 0; i < (needles ? 19 : 11); i++) {
        const t = rng(),
          a = angle + (i % 2 ? -1 : 1) * (0.5 + rng() * 0.7),
          offset = 2 + rng() * 7
        ellipse(
          x + (X - x) * t + Math.sin(a) * offset,
          y + (Y - y) * t - Math.cos(a) * offset,
          a - Math.PI / 2,
          needles ? 3.2 + rng() * 3.1 : 2.1 + rng() * 2.2,
          needles ? 0.7 : 1.3 + rng() * 0.8,
          156 + rng() * 96,
        )
      }
    if (depth)
      for (let side = -1; side <= 1; side++)
        fork(
          X,
          Y,
          angle * 0.67 + side * (0.49 + rng() * 0.35),
          length * (0.64 + rng() * 0.14),
          depth - 1,
        )
  }
  fork(128, 246, 0, 67, 5)
  // The twig network alone covers only ~20% of the card. Fill the interior
  // with individual leaves/needle fans, retaining gaps and a rounded outline;
  // otherwise the averaged alpha falls below the cutout threshold in the
  // smallest mips and distant crowns disappear altogether.
  for (let y = 22; y < 230; y += 7)
    for (let x = 18; x < 239; x += 7) {
      const X = x + (rng() - 0.5) * 7,
        Y = y + (rng() - 0.5) * 7,
        dx = (X - 128) / 110,
        dy = (Y - 126) / 106
      if (dx * dx + dy * dy > 1 || rng() < 0.065) continue
      ellipse(
        X,
        Y,
        Math.atan2(dy, dx) + (rng() - 0.5) * 1.2,
        needles ? 6 + rng() * 2 : 4.2 + rng() * 1.2,
        needles ? 1.4 + rng() * 0.7 : 2.4 + rng() * 0.9,
        172 + rng() * 78,
      )
    }
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const dx = (x - 128) / 122,
        dy = (y - 139) / 127,
        taper = Math.min(1, Math.max(0, (1 - dx * dx - dy * dy) * 8)),
        k = ((size - 1 - y) * size + x) * 4 + 3
      data[k] = Math.round(data[k] * taper)
      // Transparent texels still participate in RGB minification. Extend a
      // leaf tone into them so alpha-filtered foliage doesn't acquire a black
      // halo or turn charcoal when a whole spray becomes a few pixels wide.
      if (!data[k]) data[k - 3] = data[k - 2] = data[k - 1] = 194
    }
  const texture = new T.DataTexture(data, size, size)
  texture.name = needles ? '唐针叶簇' : '唐阔叶簇'
  texture.minFilter = T.LinearMipmapLinearFilter
  texture.magFilter = T.LinearFilter
  texture.generateMipmaps = true
  texture.anisotropy = 2
  texture.needsUpdate = true
  return texture
}

export function canopyMaterial(kind: 'leaves' | 'needles', uniforms: Uniforms) {
  const material = foliageMaterial(kind, uniforms)
  const mask = twigMask(kind === 'needles')
  material.map = mask
  material.vertexColors = true
  // The procedural mask belongs to this material, unlike woods' shared map.
  material.addEventListener('dispose', () => mask.dispose())
  return material
}
