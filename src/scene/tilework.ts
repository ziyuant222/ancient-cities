import * as T from 'three'

// A raised barrel tile sits over the joint between two concave courses. Cut each
// course at the hip instead of stretching a rectangular texture into the corners.
export function tileRows(n: number, hip = 0.56) {
  const positions: number[] = [],
    UV: number[] = [],
    idx: number[] = []
  const sections = 6,
    sides = 5
  const ratio = 0.54
  for (let face = 0; face < 4; face++) {
    const front = face % 2 === 0,
      count = front ? n : Math.round(ratio * n)
    const point = (x: number, y: number, z: number) => {
      const k = positions.length / 3
      if (face === 0) positions.push(x, y, z)
      if (face === 1) positions.push(z, y, -x)
      if (face === 2) positions.push(-x, y, -z)
      if (face === 3) positions.push(-z, y, x)
      UV.push(x + 0.5, z)
      return k
    }
    for (let i = 0; i < count; i++) {
      const u = (i + 0.5) / count - 0.5
      const max = Math.min(1, (1 - 2 * Math.abs(u)) / (front ? hip : 1))
      const radius = 0.252 / count
      for (let j = 0; j <= sections; j++) {
        const v = (j * max) / sections,
          width = 1 - v * (front ? hip : 1)
        const depth = 0.5 * (1 - v * (front ? 1 : hip))
        const tip =
          0.14 * Math.min(1, (Math.abs(u) * 2) / Math.max(0.0001, width)) ** 4 * (1 - 0.48 * v)
        const h = v * (0.57 + 0.43 * v) + tip + 0.004
        let cap = 0
        if (j === 0) cap = point(u, h - 0.32 / n, depth + 1.04 / n)
        for (let k = 0; k <= sides; k++) {
          const a = Math.PI * (k / sides - 0.5)
          const x = u + radius * Math.sin(a)
          const y = h + (Math.cos(a) * 1.62) / n
          const b = point(x, y, depth + (0.76 - 0.64 * v) / n)
          if (k && j) {
            const p = b - sides - 1
            idx.push(p - 1, p, b, b, b - 1, p - 1)
          }
          if (!j && k) idx.push(cap, b, b - 1)
        }
      }
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(UV, 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

// A small, original diagram of Qing beam painting. It is applied to Taihe Hall only.
// Its symmetry, nested chevrons and central pearl describe the composition, not a tracing.
let panel: T.Texture | undefined
export function paintedBeam() {
  if (typeof document === 'undefined') return null
  if (panel) return panel
  const canvas = document.createElement('canvas')
  canvas.width = 1536
  canvas.height = 212
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#194457'
  ctx.fillRect(0, 0, 1536, 212)
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  const gold = '#dbb66b'
  const path = (stroke: string, line: number, ...xy: number[]) => {
    ctx.strokeStyle = stroke
    ctx.lineWidth = line
    ctx.beginPath()
    for (let i = 0; i < xy.length; i += 2) ctx.lineTo(xy[i], xy[i + 1])
    ctx.stroke()
  }
  function ring(x: number, y: number, r: number, color: string, d = 3) {
    ctx.strokeStyle = color
    ctx.lineWidth = d
    ctx.beginPath()
    ctx.arc(x, y, r, 0, 6.29)
    ctx.stroke()
  }
  function cloud(x: number, y: number, r: number) {
    ctx.strokeStyle = gold
    ctx.lineWidth = 2
    ctx.beginPath()
    for (let i = 0; i < 80; i++) {
      const a = i * 0.14,
        R = r * (1 - i / 80)
      ctx.lineTo(x + R * Math.cos(a), y + R * 0.74 * Math.sin(a))
    }
    ctx.stroke()
  }
  function dragon(x: number, y: number, w: number, h: number) {
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(w, h)
    for (const [color, l] of [
      ['#69462b', 22],
      [gold, 18],
      ['#9d652d', 10],
    ] as const) {
      ctx.strokeStyle = color
      ctx.lineWidth = l
      ctx.beginPath()
      ctx.moveTo(0, -12)
      ctx.bezierCurveTo(65, -3, 81, -72, 133, 7)
      ctx.bezierCurveTo(168, 60, 229, 30, 221, -5)
      ctx.bezierCurveTo(214, -51, 159, -42, 171, -14)
      ctx.bezierCurveTo(181, 11, 229, -30, 268, -17)
      ctx.stroke()
    }
    for (let k = 0; k < 38; k++) {
      const a = k / 38
      path(
        gold,
        1.6,
        k * 3.5,
        Math.sin(a * 6.28) * -26 - 12,
        k * 3.5 + 6,
        Math.sin(a * 6.28) * -26 - 4,
      )
    }
    for (const d of [-1, 1]) {
      path(gold, 4, 252, -24, 227, -33 + d * 12, 224, -35 + d * 22, 207, -46 + d * 33)
      path(gold, 5, 127, 8, 116, d * 24, 85, d * 32)
      for (let j = 0; j < 5; j++)
        path(gold, 2, 85, d * 32, 67 + j * 6, d * (45 - Math.abs(j - 2) * 3))
      path(gold, 1.4, 272, -15, 298, -20 + d * 15, 308, -16 + d * 15)
    }
    ring(268, -18, 12, gold, 9)
    ring(275, -22, 4, '#102d36')
    path(gold, 6, 274, -13, 292, -11, 282, -5, 269, -6)
    ctx.restore()
  }
  for (const a of [1, -1]) {
    ctx.save()
    if (a < 0) {
      ctx.translate(1536, 0)
      ctx.scale(-1, 1)
    }
    ctx.fillStyle = '#235b51'
    ctx.beginPath()
    ctx.moveTo(150, 3)
    ctx.lineTo(480, 3)
    ctx.lineTo(405, 106)
    ctx.lineTo(480, 209)
    ctx.lineTo(150, 209)
    ctx.lineTo(85, 106)
    ctx.fill()
    for (const x of [45, 52, 112, 133, 149, 445, 454, 483, 499]) {
      const d = x < 80 ? 0 : 73
      path(gold, x === 445 ? 10 : 3, x, 4, x - d, 106, x, 208)
    }
    for (const j of [4, 12, 19]) path(gold, j === 4 ? 7 : 2, 1, j, 768, j)
    for (const j of [208, 200, 193]) path(gold, j === 208 ? 7 : 2, 1, j, 768, j)
    for (let k = 0; k < 5; k++) cloud(23, 30 + k * 37, 15)
    for (let k = 0; k < 7; k++) {
      cloud(187 + k * 34, 37 + 6 * Math.cos(k), 13)
      cloud(191 + k * 34, 170 - 9 * Math.cos(k), 13)
      cloud(501 + k * 34, 46 + 10 * Math.sin(k), 15)
      cloud(472 + k * 42, 166 + 10 * Math.cos(k), 12)
    }
    dragon(400, 105, -0.81, 1)
    dragon(452, 114, 0.96, 1.11)
    ctx.restore()
  }
  ring(768, 93, 17, gold, 7)
  ring(768, 93, 11, '#ba4124', 12)
  panel = new T.CanvasTexture(canvas)
  panel.colorSpace = T.SRGBColorSpace
  panel.anisotropy = 8
  return panel
}
