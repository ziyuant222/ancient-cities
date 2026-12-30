// Relative heights, not a survey DEM. The terrain mesh, footfalls, approach
// splines, and the visitor's altimeter all sample these very same triangles.
const smooth = (a: number, b: number, v: number) => {
  const x = Math.max(0, Math.min(1, (v - a) / (b - a)))
  return x * x * (3 - 2 * x)
}
function plain(x: number, z: number) {
  const east = smooth(-4200, 4650, x)
  const south = smooth(-3800, 5550, z)
  const ridge = z + x * 0.108 + 93 * Math.sin(x * 0.00086)
  let y = 4 + 36 * south + 12 * east + 1.2 * Math.sin(x * 0.0013) * Math.sin(z * 0.002)
  // Shallow loess ridges. Their exact position and height are inferred.
  y += 3.4 * Math.cos((ridge - 90) * 0.00478) * (0.6 + 0.4 * south)
  y += 19 * Math.exp(-((x - 2820) ** 2 / 1400000 + (z - 2970) ** 2 / 696000))
  const shelf = (u: number, v: number, w: number, d: number, h: number, edge = 260) => {
    const f = smooth(0, edge, Math.max(Math.abs(x - u) - w, Math.abs(z - v) - d))
    y = h + (y - h) * f
  }
  // Longshou plateau falls gently into the southern approach. Quiet,
  // level building pads keep stone plinths in contact with the ground.
  shelf(0, -2182, 509, 962, 14)
  shelf(0, -1680, 1450, 120, 14)
  shelf(0, 432, 220, 105, 21)
  shelf(-1490, -1470, 153, 87, 14)
  shelf(0, 1640, 563, 145, 27)
  shelf(0, 5452, 220, 112, 44)
  shelf(2230, 4080, 247, 275, 44)
  shelf(-3110, 1014, 530, 569, 17, 304)
  shelf(3110, 1014, 530, 569, 27, 258)
  shelf(2190, -4220, 916, 1277, 8 + 14 * smooth(-3332, -3646, z), 230)
  shelf(2150, -4840, 669, 368, 17, 314)
  shelf(4265, 4950, 651, 530, 39, 310)
  return y
}
export const interval = 20
const edge = 6000
const n = (edge * 2) / interval + 1
export class Loess {
  samples = new Float32Array(n * n)
  constructor() {
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++)
        this.samples[j * n + i] = plain(i * interval - edge, j * interval - edge)
  }
  at(x: number, z: number) {
    const X = Math.max(0, Math.min(n - 1.0001, (x + edge) / interval)),
      Z = Math.max(0, Math.min(n - 1.0001, (z + edge) / interval))
    const i = Math.floor(X),
      j = Math.floor(Z),
      a = X - i,
      b = Z - j,
      k = j * n + i,
      t = this.samples
    return a + b <= 1
      ? t[k] * (1 - a - b) + t[k + 1] * a + t[k + n] * b
      : t[k + n + 1] * (a + b - 1) + t[k + 1] * (1 - b) + t[k + n] * (1 - a)
  }
}
let table: Loess | undefined
export function loess() {
  return (table ??= new Loess())
}
