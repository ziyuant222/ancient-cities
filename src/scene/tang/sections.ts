type Section = [number, number, number, number]
// Cubic interpolation of parallel sections, in metres.
export function through(points: Section[]) {
  const n = points.length - 1
  return (u: number) => {
    const i = Math.min(n - 1, Math.floor(u * n)),
      f = u * n - i
    const A = points[Math.max(0, i - 1)],
      B = points[i],
      C = points[i + 1],
      D = points[Math.min(i + 2, n)]
    const row = [] as number[]
    for (let k = 0; k < 4; k++) {
      const a = A[k],
        b = B[k],
        c = C[k],
        d = D[k]
      row.push(b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a))))
    }
    return row as Section
  }
}
