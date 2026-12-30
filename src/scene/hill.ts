import * as T from 'three'

// One local height field drives the terrain triangles, vegetation and hoof contacts.
// North stays clear of West Lake. The western side rises higher against the stonework.
export function peakHeight(x: number, z: number) {
  const r = Math.hypot(x, z)
  if (r > 32) return 0.01
  const a = Math.atan2(z, x)
  const extent =
    24 + 4 * Math.sin(a) - 1.84 * Math.cos(a) + 1.1 * Math.sin(3 * a) + 1.25 * Math.cos(5 * a)
  const t = Math.min(1, Math.max(0, (extent - r) / (extent - 13.05)))
  const h = 4.7 - 1.21 * Math.max(-1, Math.min(1, x / 13))
  return (
    0.01 +
    Math.pow(t, 1.19) * (h + 0.11 * Math.sin(0.62 * x + 0.13 * z) + 0.09 * Math.sin(0.72 * z))
  )
}

export function peakMesh() {
  const xyz: number[] = [],
    uv: number[] = [],
    idx: number[] = []
  const n = 96
  for (let j = 0; j <= n; j++)
    for (let i = 0; i <= n; i++) {
      const x = (i / n - 0.5) * 64,
        z = (j / n - 0.5) * 64
      const h = peakHeight(x, z)
      xyz.push(x / 64, h / 6.5 - 0.5, z / 64)
      uv.push(i / n, j / n)
      if (i * j) {
        const v = j * (n + 1) + i
        if (Math.hypot(x, z) < 32) idx.push(v - n - 2, v - 1, v, v, v - n - 1, v - n - 2)
      }
    }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}
