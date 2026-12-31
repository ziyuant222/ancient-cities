import type { Zone } from '../../types'
import type { Districts } from './districts'
import type { House } from './buildings'

const quarter = Math.PI / 2
// Each repeated stretch meets at a post. Follow the grade in short spans.
function run(
  city: Districts,
  kind: House,
  x: number,
  z: number,
  width: number,
  h: number,
  d: number,
  a = 0,
) {
  const n = Math.ceil(width / (kind === 'garden' ? 30 : 18)),
    size = width / n
  for (let i = 0; i < n; i++) {
    const offset = size * (i + 0.5 - n / 2)
    city.place(
      kind,
      x + Math.cos(a) * offset,
      z - Math.sin(a) * offset,
      size + 0.071,
      h,
      d,
      a,
      0.57,
    )
  }
}
function cloister(
  city: Districts,
  x: number,
  z: number,
  w: number,
  d: number,
  gate: boolean,
  reverse = false,
) {
  const facing = reverse ? Math.PI : 0
  const s = reverse ? -1 : 1
  for (const sign of [-1, 1]) {
    run(city, 'gallery', x + sign * w * 0.5, z, d - 2.8, 3.98, 4.19, quarter)
    run(
      city,
      'gallery',
      x + sign * (w * 0.25 + 4.25),
      z + s * d * 0.5,
      w * 0.5 - 8.5,
      3.98,
      4.19,
      facing,
    )
  }
  if (gate) city.place('portal', x, z + s * d * 0.5, 17, 6.28, 7.64, facing, 0.74)
  run(city, 'gallery', x, z - s * d * 0.5, w + 4.16, 4.02, 4.19, facing)
}
function group(city: Districts, x: number, z: number, k: number, spread: number) {
  const p = city.p
  for (let i = 0; i < k; i++) {
    const a = i * 2.398 + 1.19,
      pitch = p.rand(0.54, 1.06) * spread
    const X = x + Math.cos(a) * pitch,
      Z = z + Math.sin(a) * pitch
    if (p.ground.height(X, Z) === null || p.ground.wet(X, Z, 2)) continue
    const h = p.rand(6.15, 13.82)
    city.place(
      'trees',
      X,
      Z,
      h * p.rand(0.57, 0.82),
      h,
      h * p.rand(0.54, 0.76),
      a,
      p.rand(0.17, 0.952),
    )
  }
}

// The texts put the pagoda in the west precinct, with a southern pond,
// lecture buildings and independent courts. Only the relationship is known;
// the individual cloister dimensions and plantings are interpretive.
export function monastery(city: Districts, zone: Zone) {
  const [x, z, w, d] = zone.rect
  const tower = city.p.city.sites.find((f) => f.id === 'dayan')
  if (!tower) return
  const [X, Z] = tower.at,
    axis = x + w * 0.527
  for (const dir of [-1, 1]) {
    run(city, 'boundary', x + w * 0.5 + dir * (w * 0.25 + 5), z + d, w * 0.5 - 10, 3.86, 2.127)
    run(city, 'boundary', x + w * 0.5 + dir * w * 0.5, z + d * 0.5, d, 3.86, 2.127, quarter)
  }
  run(city, 'boundary', x + w * 0.5, z, w, 3.86, 2.127)
  city.place('portal', x + w * 0.5, z + d, 20.6, 6.33, 9, 0, 0.733)
  cloister(city, X, Z + 9.6, 136, 189, true)
  city.place('court', X, Z - 56, 48, 10.75, 23.1)
  for (const s of [-1, 1]) {
    city.place('court', X + s * 48.5, Z + 22, 38, 7.76, 13, -s * quarter)
    city.place('canopy', X + s * 47, Z + 72, 8, 9.5, 8)
    for (const t of [1, -1]) group(city, X + 36 * s, Z + (t < 0 ? -31 : 58), 6, 9.5)
  }
  // Three stair heights, traces of the processional axis and framed side gardens.
  cloister(city, axis, z + 234, 110, 348, true)
  for (const [u, width, h] of [
    [117, 62, 12.71],
    [221, 54, 10.91],
    [321, 45, 7.43],
  ]) {
    city.place('court', axis, z + u, width, h, width * 0.462, 0, 0.82)
    for (const dir of [-1, 1]) {
      if (u !== 117)
        city.place('loft', axis + dir * 41, z + u, 28, 7.5, 10.1, -dir * quarter, 0.619)
      group(city, axis + dir * 32, z + u + 29, 5, 7.8)
    }
  }
  for (const [u, v, W, D] of [
    [X, z + 74, 133, 109],
    [X, z + 409, 129, 84],
    [x + w - 80, z + 74, 115, 99],
    [x + w - 80, z + 196, 115, 103],
    [x + w - 80, z + 328, 115, 124],
  ]) {
    cloister(city, u, v, W, D, true)
    city.place('court', u, v - D * 0.27, W * 0.441, 7.911, 16)
    for (const s of [-1, 1]) {
      group(city, u + s * W * 0.25, v + D * 0.13, 6, 9)
      city.place('home', u + s * W * 0.395, v, D * 0.55, 4, 8.9, -s * quarter)
    }
  }
  for (const [u, v] of [
    [X + 11, z + 144],
    [axis + 21, z + 432],
    [x + w - 84, z + 421],
    [X - 62, z + 421],
  ]) {
    group(city, u, v, 14, 19.81)
  }
}

export function palacePrecinct(city: Districts) {
  const p = city.p
  const hall = p.city.sites.find((f) => f.id === 'hanyuan'),
    gate = p.city.sites.find((f) => f.id === 'danfeng')
  if (!hall || !gate) return
  const [x, z] = hall.at
  // Keep the 610 m forecourt unobstructed. The excavated watercourse south
  // of the hall must not be mistaken for an enclosing wall.
  for (const dir of [-1, 1]) {
    city.place('court', x + 128.5 * dir, z + 39, 48.6, 8.6, 16.4, -dir * quarter, 0.68)
    city.place('court', x + 128.5 * dir, z + 86, 32.4, 7.86, 16.4, -dir * quarter, 0.623)
    for (const [u, width] of [
      [194, 176],
      [351, 62],
    ])
      run(city, 'boundary', x + dir * u, z, width, 5.4, 3.72)
    city.place('portal', x + dir * 301, z, 28, 7.56, 10, 0, 0.59)
    run(city, 'boundary', x + dir * 384, z + 320, 574, 3.89, 2.46, quarter)
    for (let i = 0; i < 5; i++) {
      const Z = z + 177 + i * 81
      group(city, x + dir * 371, Z, 6, 11)
      group(city, x + dir * 488, Z + 3.7, 8, 13)
    }
  }
  // Beyond Hanyuan, gate and hall groups articulate the north-south sequence.
  // Main hall footprints and decoration at these stops remain conjectural.
  city.place('portal', x, z - 170, 34.1, 8.19, 13.1, 0, 0.73)
  for (const sign of [-1, 1]) {
    run(city, 'gallery', x + sign * 99, z - 170, 164, 4.481, 4.61)
    run(city, 'gallery', x + sign * 159, z - 235, 129, 4.477, 4.61, quarter)
    for (const side of [-1, 1])
      city.place('court', x + sign * 90, z - 235 + side * 28, 32, 8.04, 13, -sign * quarter)
    group(city, x + sign * 60, z - 265, 8, 11.4)
  }
  for (const [dist, width, h] of [
    [300, 61, 13.4],
    [460, 54, 11.9],
  ]) {
    city.place('court', x, z - dist, width, h, 27, 0, 0.79)
    for (const dir of [-1, 1]) {
      city.place(
        'court',
        x + dir * 103,
        z - dist + 17,
        dist === 300 ? 38 : 48,
        7.86,
        14,
        -dir * quarter,
        0.64,
      )
      // Low subsidiary rooms give the large halls a readable hierarchy. They
      // belong to the northern courts, never to the 610 m ceremonial forecourt.
      city.place('residence', x + dir * 95, z - dist - 39, 26, 5.12, 11, 0, 0.56)
    }
  }
  // Continue the existing flank corridors instead of scattering isolated
  // pavilions. These enclosure proportions are interpretive, not new claims
  // about the footprints of Xuanzheng or Zichen halls.
  for (const dir of [-1, 1]) run(city, 'gallery', x + dir * 159, z - 425, 250, 4.47, 4.61, quarter)
  for (const dist of [380, 550]) {
    for (const dir of [-1, 1]) run(city, 'gallery', x + dir * 88.5, z - dist, 142, 4.47, 4.61)
    city.place('portal', x, z - dist, 35, 6.37, 8.6, 0, 0.67)
  }
}
export function upperCourt(city: Districts, zone: Zone) {
  const [x, z, w, d] = zone.rect
  for (const sign of [-1, 1])
    for (let i = 0; i < 2; i++) {
      const center = x + w * 0.5 + sign * 298,
        Z = z + d * (i + 0.5) * 0.5
      cloister(city, center, Z, 207, 148, true)
      for (const side of [-1, 1]) {
        city.place('court', center + side * 69, Z, 78, 7.81, 14, -side * quarter)
        city.place('home', center + side * 39, Z + 49, 46, 4.23, 11, Math.PI)
        group(city, center + side * 28, Z + 11, 7, 13)
      }
      city.place('court', center, Z - 43, 61.5, 10.4, 24.7)
    }
}
// Record the sequence of courts, not a surveyed plan of the lost palace.
// Chengtian -> Taiji gate -> main hall -> inner courts. Leave the central
// threshold and both side gates open through the actual collision map.
export function taijiCourt(city: Districts) {
  const hall = city.p.city.sites.find((s) => s.id === 'taiji' && s.kind === 'hall')
  if (!hall) return
  const [x, z] = hall.at
  const main = z + 208
  city.place('portal', x, main, 34, 7.83, 12, 0, 0.65)
  for (const side of [-1, 1]) {
    run(city, 'gallery', x + side * 74, main, 114, 5.7, 5.41)
    const X = x + side * 131
    run(city, 'gallery', X, z + 140.5, 132, 5.49, 5.42, quarter)
    city.place('portal', X, z + 63, 21.2, 6.58, 9.2, -side * quarter, 0.617)
    run(city, 'gallery', X, z - 6, 117, 5.49, 5.42, quarter)
    run(city, 'gallery', x + side * 71, z - 66, 117, 4.962, 5.42)
    city.place('court', x + side * 99, z + 115, 38, 8.47, 14, -side * quarter, 0.47)
    city.place('court', x + side * 78, z - 21, 26, 7.63, 14.2, 0, 0.784)
    for (let k = 0; k < 3; k++) group(city, x + side * 113, z + 31 + k * 53, 4, 6.7)
    for (const dx of [178, 234, 298, 361, 401]) group(city, x + side * dx, main + 49, 6, 12)
    // Offices lie outside the east and west corridors. Vary the widths,
    // with service halls behind an entry court.
    for (let i = 0; i < 2; i++)
      for (let j = 0; j < 3; j++) {
        const u = x + side * (234 + i * 161),
          v = main + 143 - j * 224
        cloister(city, u, v, 137, 191, true)
        city.place('court', u, v - 58, 54 - i * 9, 7.83, 14.6, 0, 0.52)
        city.place('court', u, v - 4, 38, 6.02, 14.4, 0, 0.722)
        for (const s of [-1, 1]) {
          city.place('home', u + s * 45, v + 31, 66, 5.2, 11, -s * quarter, 0.593)
          group(city, u + s * 23, v + 32, 6, 9)
        }
      }
    run(city, 'boundary', x + side * 455, z - 299, 1446, 4.86, 3.4, quarter)
  }
  city.place('portal', x, z - 66, 25, 6.7, 9.14, 0, 0.72)
  for (let i = 0; i < 2; i++) {
    const mid = z - 272 - i * 346
    for (const k of [-1, 0, 1]) {
      const u = x + k * 298,
        w = k ? 243 : 273
      cloister(city, u, mid, w, 306, true)
      city.place('court', u, mid - 73, k ? 57 : 71, k ? 10 : 12, 23, 0, 0.821)
      city.place('court', u, mid + 39, 41, 7.44, 17, 0, 0.48)
      for (const s of [-1, 1]) {
        city.place('court', u + s * (w / 2 - 39), mid - 22, 65, 7.4, 16, -s * quarter, 0.556)
        city.place('home', u + s * (w / 2 - 44), mid + 82, 57, 5.08, 14, -s * quarter, 0.74)
        for (let j = 0; j < 4; j++) group(city, u + s * 47, mid + 7 + j * 35, 7, 10.6)
      }
    }
  }
}
