import type { Pen } from '../pen'
import type { Zone } from '../../types'
import { sight } from '../sights'
import { insideLot } from '../plan'
import { randomSource } from '../geometry'
import { revision } from '../../validate.mjs'
import { portalSize } from './gates'
import { surfaceAtlas, layEarth } from './terrain'
import { avenueside, verges, streetEdges } from './gutters'
import { vigil } from './festival'
import { shoreGallery, pondPlants } from './shore'
import { air } from './air'
import { Districts } from './districts'
import { monastery, palacePrecinct, upperCourt, taijiCourt } from './courts'
import { bazaar, type Shop } from './bazaar'
import { stations } from './streetlife'

const half = Math.PI * 0.5
type Gap = [number, number, boolean?]
type Wall = 'rampart' | 'boundary' | 'garden'

// A gap replaces a stretch of wall. The opening, visible jambs and riding
// collision are placed together, including on the oblique palace enclosure.
function masonry(
  city: Districts,
  kind: Wall,
  x: number,
  z: number,
  X: number,
  Z: number,
  d: number,
  h: number,
  gaps: Gap[],
) {
  const length = Math.hypot(X - x, Z - z),
    a = Math.atan2(z - Z, X - x),
    dx = (X - x) / length,
    dz = (Z - z) / length
  const slice = (l: number, r: number) => {
    const n = Math.ceil((r - l) / 24)
    if (r <= l + 0.06) return
    const step = (r - l) / n
    for (let j = 0; j < n; j++) {
      const t = l + step * (j + 0.5)
      city.place(
        kind,
        x + dx * t,
        z + dz * t,
        step + 0.08,
        h,
        d,
        a,
        0.46 + 0.042 * Math.cos((x + z + t) * 0.1),
      )
    }
  }
  let from = 0
  for (const [offset, width, door] of gaps.sort((a, b) => a[0] - b[0])) {
    if (offset < 0 || offset > length) continue
    slice(from, offset - width / 2)
    if (door)
      city.place(
        'portal',
        x + dx * offset,
        z + dz * offset,
        width,
        kind === 'rampart' ? h + 1.75 : 4.12,
        d + 1.4,
        a,
      )
    from = offset + width / 2
  }
  slice(from, length)
}

function precincts(city: Districts) {
  const { p } = city
  for (const e of p.ground.segments) {
    if (e.kind !== 'wall') continue
    const [x, z] = e.a,
      [X, Z] = e.b
    const holes: Gap[] = []
    for (const f of p.city.sites) {
      if (f.kind !== 'gate' || f.id === 'anren') continue
      const a = f.at[0] - x,
        b = f.at[1] - z
      if (Math.abs(a * e.dz - b * e.dx) / e.length > 1.2) continue
      holes.push([(a * e.dx + b * e.dz) / e.length, (portalSize(f.id)[0] - 0.12) * (f.size ?? 1)])
    }
    if (x === X && Math.abs(x) >= 4860)
      for (const cross of [-1470, 431.7, 2688]) holes.push([Math.abs(cross - z), 24, true])
    if (z === Z && z > 5400)
      for (const cross of [-1460, 1460]) holes.push([Math.abs(cross - x), 24, true])
    if (x === X && Math.abs(x) === 1410)
      for (const cross of [-2285, -1470, -493]) {
        const gap = Math.abs(cross - z)
        if (holes.every(([center, width]) => Math.abs(center - gap) > width / 2 + 9))
          holes.push([gap, 18, true])
      }
    if (x === X && Z < -4600 && z === -3200) holes.push([862, 17, true])
    masonry(city, 'rampart', x, z, X, Z, e.w, e.w === 11 ? 8.5 : 7.1, holes)
  }
}

function rim(city: Districts, zone: Zone, market = false) {
  const [x, z, w, d] = zone.rect,
    p = city.p,
    h = market ? 3.6 : 3.13,
    large = w > 800
  const shrine = p.city.sites.find((f) => f.id === 'dayan'),
    templeZone =
      shrine &&
      p.ground.plan.zones.find(
        (q) =>
          q.kind === 'court' &&
          shrine.at[0] > q.rect[0] &&
          shrine.at[0] < q.rect[0] + q.rect[2] &&
          shrine.at[1] > q.rect[1] &&
          shrine.at[1] < q.rect[1] + q.rect[3],
      ),
    templeWard =
      !market &&
      zone.kind === 'ward' &&
      !!shrine &&
      shrine.at[0] > x &&
      shrine.at[0] < x + w &&
      shrine.at[1] > z &&
      shrine.at[1] < z + d
  for (const side of [0, 1]) {
    const ns: Gap[] = market
      ? [
          [w / 2 - 155, 18, true],
          [w / 2 + 155, 18, true],
        ]
      : large
        ? [[w / 2, 12, true]]
        : []
    // Interpretive exception for the temple ward: a direct south approach
    // aligned with the pagoda's own portal, in addition to the regular gates.
    if (templeWard && templeZone && side === 1)
      ns.push([templeZone.rect[0] + templeZone.rect[2] / 2 - x, 20.6, true])
    if (!side && x === 80 && z === 1685) ns.push([13, 13])
    const ew: Gap[] = market
      ? [
          [844 - z, 18, true],
          [1176 - z, 18, true],
        ]
      : [[d / 2, 12, true]]
    masonry(city, 'boundary', x, z + d * side, x + w, z + d * side, 2.66, h, ns)
    masonry(city, 'boundary', x + w * side, z, x + w * side, z + d, 2.66, h, ew)
  }
}

function grove(city: Districts, x: number, z: number, r: number) {
  city.place('trees', x, z, r * 0.741, r, r * 0.74, city.p.rand(0, 6.283), city.p.rand())
}

// Four domestic compositions share the same lane setback, not the same roof
// stretched to fit every plot. Layouts and dimensions are interpretive: no
// individual house is being attributed to an excavated address.
function dwelling(city: Districts, x: number, z: number, w: number, d: number) {
  const p = city.p
  // Isolate each courtyard from its neighbour's detail and planting choices.
  p.random(parseInt(revision([p.city.seed, 'dwelling', x, z]), 36), () => {
    const choice = p.rand(),
      form = choice < 0.16 ? 'double' : choice < 0.43 ? 'side' : choice < 0.72 ? 'work' : 'compact',
      shade = p.rand(0.34, 0.84),
      main = form === 'double' ? 'residence' : form === 'compact' ? 'cottage' : 'home',
      gateX =
        x + (form === 'double' ? -0.27 : form === 'work' ? -0.18 : form === 'side' ? 0.2 : 0) * w
    const W = w * (form === 'double' ? 0.84 : form === 'compact' ? 0.74 : 0.8)
    city.place(
      main,
      x,
      z - d * 0.32,
      W,
      p.rand(0.93, 1.06) * (form === 'double' ? 5.3 : form === 'compact' ? 3.45 : 4),
      d * 0.255,
      0,
      shade,
    )
    // Narrow lower wings face into the yard. The service side is longer in a
    // workyard; a side court instead opens one flank for light and a tree.
    for (const side of [-1, 1]) {
      const service = form === 'work' && side === -1,
        short = form === 'side' && side === 1
      city.place(
        service ? 'workshop' : 'cottage',
        x + side * w * 0.37,
        z + (short ? -0.005 : 0.025) * d,
        d * (service ? 0.45 : short ? 0.32 : 0.41),
        p.rand(3.15, service ? 3.95 : 3.64),
        w * 0.215,
        -side * half,
        shade - (side < 0 ? 0.08 : 0.02),
      )
    }
    if (form !== 'compact') {
      // A cross-house gives the larger residence two successive courts. Other
      // lots have an off-axis service room and a visibly open entrance yard.
      city.place(
        form === 'double' ? 'home' : form === 'work' ? 'workshop' : 'cottage',
        x + (form === 'double' ? 0.18 : form === 'work' ? 0.24 : -0.22) * w,
        z + d * 0.365,
        w * (form === 'double' ? 0.39 : 0.35),
        form === 'double' ? 3.88 : 3.27,
        d * 0.19,
        Math.PI,
        shade - 0.09,
      )
    }
    // Three short enclosing walls and a real, unobstructed gate rather than
    // filling the south edge with another identical, full-width house.
    city.place('garden', x, z - d * 0.5, w, 1.96, 0.63)
    for (const side of [-1, 1]) city.place('garden', x + side * w * 0.5, z, d, 1.98, 0.59, half)
    const gateWidth = Math.min(6.2, w * 0.18),
      frontZ = z + d * 0.5,
      left = x - w * 0.5,
      right = x + w * 0.5
    for (const [a, b] of [
      [left, gateX - gateWidth / 2],
      [gateX + gateWidth / 2, right],
    ])
      if (b - a > 0.5) city.place('garden', (a + b) / 2, frontZ, b - a, 1.88, 0.59)
    // The low tie beam is below the eave height: at 4.24 m eaves its underside
    // clears 3.25 m, leaving room above a mounted rider rather than just a camera.
    city.place('portal', gateX, frontZ, gateWidth, 4.24, 2.34, 0, shade)
    // Plant the open corner rather than a wing or the entrance's riding line.
    if (form !== 'double' && p.rand() < 0.46)
      grove(city, x + (form === 'side' ? 0.08 : -0.08) * w, z - d * 0.01, p.rand(4.2, 6.2))
  })
}

// Low garden walls around an open plot or estate. The plot is intentionally
// larger than a standard courtyard lot, leaving room for trees and yards.
function enclosure(
  city: Districts,
  x: number,
  z: number,
  w: number,
  d: number,
  gateX: number,
  gateWidth: number,
  shade = 0.62,
) {
  city.place('garden', x, z - d / 2, w, 1.96, 0.63)
  for (const side of [-1, 1]) city.place('garden', x + (side * w) / 2, z, d, 1.98, 0.59, half)
  const frontZ = z + d / 2,
    left = x - w / 2,
    right = x + w / 2
  for (const [a, b] of [
    [left, gateX - gateWidth / 2],
    [gateX + gateWidth / 2, right],
  ])
    if (b - a > 0.5) city.place('garden', (a + b) / 2, frontZ, b - a, 1.88, 0.59)
  city.place('portal', gateX, frontZ, gateWidth, 4.24, 2.34, 0, shade)
}

// A larger estate or minor religious foundation: hall, rear room, side wings,
// walled forecourt and a few planted corners. Form and placement are
// interpretive, not an attribution to a named historical residence.
function estate(city: Districts, x: number, z: number, w: number, d: number) {
  const p = city.p
  const shade = p.rand(0.34, 0.82)
  city.place(
    'residence',
    x,
    z - d * 0.16,
    p.rand(24, 32),
    p.rand(4.8, 5.8),
    p.rand(9.5, 11.5),
    0,
    shade,
  )
  city.place(
    'home',
    x,
    z + d * 0.22,
    p.rand(22, 28),
    p.rand(4.2, 4.9),
    p.rand(9, 11),
    Math.PI,
    shade - 0.06,
  )
  for (const side of [-1, 1])
    city.place(
      'home',
      x + side * w * 0.28,
      z + d * 0.03,
      p.rand(20, 27),
      p.rand(3.8, 4.5),
      8.8,
      -side * half,
      shade - (side < 0 ? 0.06 : 0.02),
    )
  if (p.rand() < 0.72)
    city.place(
      'court',
      x + w * 0.14,
      z - d * 0.05,
      p.rand(18, 23),
      p.rand(6.8, 8.2),
      p.rand(12, 14.5),
      0,
      shade + 0.05,
    )
  for (const side of [-1, 1])
    for (const sz of [-1, 1])
      if (p.rand() < 0.8) grove(city, x + side * w * 0.39, z + sz * d * 0.31, p.rand(6.2, 10.2))
  enclosure(city, x, z, w, d, x - w * 0.25, Math.min(6.8, w * 0.09), shade)
}

// A walled garden or orchard with optional small care-taker room. Trees are
// planted in an irregular quincunx rather than a uniform grove clump.
function gardenPlot(city: Districts, x: number, z: number, w: number, d: number, cottage: boolean) {
  const p = city.p,
    shade = p.rand(0.38, 0.76)
  if (cottage)
    city.place(
      'cottage',
      x - w * 0.18,
      z - d * 0.28,
      p.rand(13, 18),
      3.3,
      p.rand(7.2, 8.6),
      0,
      shade,
    )
  const rows = 4,
    cols = 5
  for (let i = 0; i < cols; i++)
    for (let j = 0; j < rows; j++) {
      if ((i + j) % 7 === 0 || p.rand() < 0.12) continue
      const X = x + (i / (cols - 1) - 0.5) * w * 0.72 + p.rand(-3.2, 3.2),
        Z = z + (j / (rows - 1) - 0.5) * d * 0.68 + p.rand(-2.6, 2.6)
      if (cottage && j === 0 && i < 2) continue
      grove(city, X, Z, p.rand(5.4, 10.2))
    }
  enclosure(city, x, z, w, d, x + w * 0.12, Math.min(6.2, w * 0.11), shade)
}

// The temple ward is a mixed precinct: east of the west lane sits the
// monastery, while the remaining plots are larger estates, gardens, orchards
// and a few ordinary residences rather than an even carpet of small yards.
// This is an interpretive land-use composition, not a surveyed parcel map.
function mixedPrecinct(city: Districts, zone: Zone, templeWest: number) {
  const [x, z, w, d] = zone.rect,
    p = city.p
  const rightLimit = templeWest - 28
  const columns = [0, 1, 2, 3].map((i) => ({
    center: x + ((i + 0.5) * (rightLimit - x)) / 4,
    width: ((rightLimit - x) / 4) * 0.76,
  }))
  const rows = [0.125, 0.375, 0.625, 0.875].map((t) => ({
    center: z + d * t,
    depth: d * 0.25 - 26,
  }))
  const kinds = [
    ['garden', 'estate', 'garden', 'estate'],
    ['estate', 'dwelling', 'estate', 'garden'],
    ['garden', 'estate', 'dwelling', 'estate'],
    ['estate', 'garden', 'estate', 'garden'],
  ]
  for (let j = 0; j < rows.length; j++)
    for (let i = 0; i < columns.length; i++) {
      const col = columns[i],
        row = rows[j],
        kind = kinds[j][i]
      if (kind === 'dwelling') {
        dwelling(city, col.center, row.center, col.width * 0.52, row.depth * 0.64)
        for (const side of [-1, 1])
          grove(
            city,
            col.center + side * col.width * 0.4,
            row.center + p.rand(-12, 12),
            p.rand(6, 9.4),
          )
      } else if (kind === 'estate')
        estate(city, col.center, row.center, col.width * 0.84, row.depth * 0.9)
      else
        gardenPlot(city, col.center, row.center, col.width * 0.84, row.depth * 0.9, p.rand() < 0.5)
    }
}

// Joined domestic parcels, not isolated villas. Four quarter bands keep the
// interpretive service lanes distinct from the documented central ward street.
// Layout RNG is local: details/trees cannot reshuffle adjacent parcels.
function wardFabric(city: Districts, zone: Zone) {
  const [x, z, w, d] = zone.rect,
    p = city.p,
    large = w > 800,
    rng = randomSource(parseInt(revision([p.city.seed, 'ward-fabric', x, z]), 36)),
    mainEW = large ? 15 : 11,
    mainNS = large ? 15 : 5.3,
    service = 4.6
  const bands = (origin: number, size: number, middle: number) => {
    const cuts = [
      origin + 6,
      origin + size * 0.25,
      origin + size * 0.5,
      origin + size * 0.75,
      origin + size - 6,
    ]
    return cuts
      .slice(0, -1)
      .map((a, i) => [
        a + (i ? (i === 2 ? middle : 5.3) / 2 : 0),
        cuts[i + 1] - (i < 3 ? (i === 1 ? middle : 5.3) / 2 : 0),
      ])
  }
  const xs = bands(x, w, mainNS),
    zs = bands(z, d, mainEW)
  city.lane(x, z + d / 2 - mainEW / 2, w, mainEW)
  city.lane(x + w / 2 - mainNS / 2, z + 3, mainNS, d - 6)
  for (const t of [0.25, 0.75]) {
    city.lane(x + 4, z + d * t - 2.65, w - 8, 5.3)
    city.lane(x + w * t - 2.65, z + 4, 5.3, d - 8)
  }
  for (const [left, right] of xs)
    for (const [back, front] of zs) {
      const rows = Math.max(1, Math.round((front - back) / 35)),
        depth = (front - back - service * (rows - 1)) / rows,
        cols = Math.max(1, Math.round((right - left) / (29 + rng() * 5))),
        weights = Array.from({ length: cols }, () => 0.84 + rng() * 0.32),
        total = weights.reduce((a, b) => a + b, 0)
      let edge = left
      for (const weight of weights) {
        const width = ((right - left) * weight) / total,
          X = edge + width / 2
        for (let j = 0; j < rows; j++) {
          const Z = back + depth / 2 + j * (depth + service)
          if (p.city.sites.some((f) => insideLot(f, X, Z, Math.max(width, depth) * 0.55))) continue
          // Existing waiting corners are shared public space, not private lots.
          if (
            stations.some(
              (s) => Math.abs(s.x - X) < width / 2 + 1.6 && Math.abs(s.z - Z) < depth / 2 + 1.6,
            )
          )
            continue
          // Southern edge wards stay quieter; their unbuilt plots are enclosed
          // gardens rather than unbounded bare gaps. This is not a parcel survey.
          if (rng() < (z > 3680 ? 0.21 : 0.035)) gardenPlot(city, X, Z, width, depth, false)
          else dwelling(city, X, Z, width, depth)
        }
        edge += width
      }
      for (let j = 1; j < rows; j++)
        city.lane(left, back + j * depth + (j - 1) * service, right - left, service)
    }
}

// Separate four open cross-streets and narrow lanes from private courtyards.
// 16 subdivisions are a planning pattern, not an inventory of excavated homes.
export function residential(city: Districts, zone: Zone) {
  const [x, z, w, d] = zone.rect,
    p = city.p
  const court = zone.kind === 'court',
    abbey = court && z === 3837 && x === 2016
  if (abbey) {
    monastery(city, zone)
    return
  }
  if (court && z === -4242) {
    upperCourt(city, zone)
    return
  }
  if (!court) rim(city, zone)
  const sites = p.city.sites.filter(
    (f) =>
      Math.abs(f.at[0] - x - w / 2) < w / 2 + 127 && Math.abs(f.at[1] - z - d / 2) < d / 2 + 127,
  )
  const nearTemple = !court && x > 1400 && x < 2010 && z > 3730 && z < 4200
  const precinct =
    !court &&
    p.city.sites.some(
      (f) => f.id === 'dayan' && f.at[0] > x && f.at[0] < x + w && f.at[1] > z && f.at[1] < z + d,
    )
  if (!court && !precinct) {
    wardFabric(city, zone)
    return
  }
  const lotWidth = p.rand(41.5, 53),
    lotDepth = p.rand(39, 57)
  const nx = court
    ? Math.max(1, Math.round(w / 138))
    : 4 * Math.max(1, Math.round(w / (4 * lotWidth)))
  const nz = court
    ? Math.max(1, Math.round(d / 133))
    : 4 * Math.max(1, Math.round(d / (4 * lotDepth)))
  const large = w > 800,
    alleyX = court ? 0 : large ? 12 : 5.3,
    alleyZ = court ? 0 : 11
  const pitch = (w - 15 - alleyX) / nx,
    depth = (d - 15 - alleyZ) / nz
  if (!court) {
    // The large four-gate wards have a cross; the small two-gate
    // wards retain an east-west street and a quieter inner lane.
    city.lane(x, z + d / 2 - 7.5, w, 15)
    city.lane(x + w / 2 - alleyX * 0.58, z + 3, alleyX * 1.16, d - 6)
    for (const t of [0.25, 0.75]) {
      city.lane(x + 8, z + d * t - 2.61, w - 16, 5.22)
      city.lane(x + w * t - 2.64, z + 8, 5.28, d - 16)
    }
  }
  if (precinct) {
    const shrine = p.city.sites.find((f) => f.id === 'dayan')!
    const courtZone = p.ground.plan.zones.find(
      (q) =>
        q.kind === 'court' &&
        shrine.at[0] > q.rect[0] &&
        shrine.at[0] < q.rect[0] + q.rect[2] &&
        shrine.at[1] > q.rect[1] &&
        shrine.at[1] < q.rect[1] + q.rect[3],
    )
    if (courtZone) {
      const [cx, cz, cw, cd] = courtZone.rect,
        axis = cx + cw / 2
      // Perimeter lanes frame the temple precinct and connect the ward gates
      // to the pagoda's own south portal.
      city.lane(cx, cz + cd, cw, z + d - (cz + cd))
      city.lane(cx + cw, cz + 14, x + w - (cx + cw), cd - 28)
      city.lane(cx - 28, cz + 8, 28, z + d - cz - 8)
      city.lane(axis - 6, z + d, 12, 18)
    }
  }
  if (precinct) {
    const shrine = p.city.sites.find((f) => f.id === 'dayan')!
    const courtZone = p.ground.plan.zones.find(
      (q) =>
        q.kind === 'court' &&
        shrine.at[0] > q.rect[0] &&
        shrine.at[0] < q.rect[0] + q.rect[2] &&
        shrine.at[1] > q.rect[1] &&
        shrine.at[1] < q.rect[1] + q.rect[3],
    )
    mixedPrecinct(city, zone, courtZone ? courtZone.rect[0] : x + w)
    return
  }
  // The central cross divides a ward, narrow service lanes subdivide each quarter.
  // Keep a clear gap between neighbouring roofs without drawing identical square lots.
  const spacing = pitch,
    deep = depth
  // The south four columns remain sparser in this eighth-century stage, as
  // recorded for the capital's southern wards. The temple ward is treated
  // separately as a mixed temple, estate and garden district rather than
  // being packed with repeating small courtyards (interpretive layout).
  const density = precinct
    ? p.rand(0.5, 0.64)
    : p.rand(0.86, 0.994) - (z > 3680 && !court ? 0.25 : 0)
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < nz; j++) {
      const X = x + 7.5 + spacing * (i + 0.5) + (i < nx / 2 ? 0 : alleyX),
        Z = z + 7.5 + deep * (j + 0.5) + (j < nz / 2 ? 0 : alleyZ)
      if (nearTemple && X > 1988 && X < 2486 && Z > 3806 && Z < 4334) continue
      if (sites.some((f) => insideLot(f, X, Z, Math.max(deep, spacing) * 0.49))) continue
      if (court) {
        const W = p.rand(32, 51),
          H = p.rand(7.2, 12.3)
        city.place('court', X, Z - deep * 0.24, W, H, p.rand(16, 23), 0, p.rand(0.31, 0.88))
        for (const dir of [-1, 1]) {
          city.place(
            'home',
            X + spacing * 0.335 * dir,
            Z + 6,
            deep * 0.56,
            5.5,
            10,
            -dir * half,
            p.rand(),
          )
          city.place(
            'court',
            X + spacing * 0.226 * dir,
            Z + deep * 0.336,
            spacing * 0.31,
            5.32,
            11,
            Math.PI,
            p.rand(),
          )
          grove(city, X + dir * spacing * 0.161, Z + deep * 0.124, p.rand(8, 16))
        }
      } else if (p.rand() > density) {
        // Every vacant lot becomes a small orchard or garden rather than a
        // bare, windswept plot.
        const count = 3
        grove(city, X, Z, p.rand(6, 14.5))
        grove(city, X - 9, Z + 3, p.rand(5.5, 10.5))
        for (let k = 2; k < count; k++)
          grove(city, X + p.rand(-14, 14), Z + p.rand(-9, 9), p.rand(5.4, 12.4))
      } else dwelling(city, X, Z, spacing, deep)
    }
}

// New community parcels need not match the two large, surveyed markets.
function parcel(city: Districts, zone: Zone) {
  const [x, z, w, d] = zone.rect,
    p = city.p
  const shop = zone.kind === 'bazaar'
  const nx = Math.max(1, Math.floor(w / 20)),
    nz = Math.max(1, Math.floor(d / 21))
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < nz; j++) {
      const X = x + (w * (i + 0.5)) / nx,
        Z = z + (d * (j + 0.5)) / nz
      if (p.ground.busy(X, Z, Math.min(w / nx, d / nz) * 0.4)) continue
      if (w < 10 || d < 10 || p.rand() < 0.18) grove(city, X, Z, p.rand(5.1, 9.5))
      else
        city.place(
          shop ? 'front' : 'home',
          X,
          Z,
          Math.min(15, (0.718 * w) / nx),
          p.rand(3.6, 4.9),
          Math.min(9, (d / nz) * 0.671),
          0,
          p.rand(),
        )
    }
}
function market(city: Districts, zone: Zone) {
  const [x, z, w, d] = zone.rect,
    p = city.p
  rim(city, zone, true)
  const laneX = [x, x + w / 2 - 155, x + w / 2 + 155, x + w]
  const laneZ = [z, 844, 1176, z + d]
  const shops: Shop[] = []
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 3; j++) {
      const l = laneX[i],
        t = laneZ[j],
        r = laneX[i + 1],
        b = laneZ[j + 1]
      const row = (origin: number, from: number, to: number, sign: number, ns: boolean) => {
        const length = to - from - 51,
          count = Math.max(1, Math.floor(length / 14.7)),
          pitch = length / count
        for (let k = 0; k < count; k++) {
          const u = from + 25.5 + pitch * (k + 0.5)
          if (k === Math.floor(count / 2)) continue
          const mass = origin + sign * (14.4 + p.rand(-0.26, 0.25))
          const X = ns ? mass : u,
            Z = ns ? u : mass,
            ang = ns ? -half * sign : sign === 1 ? Math.PI : 0
          const tall = p.rand() < (ns ? 0.44 : 0.27)
          const W = p.rand(pitch - 3.46, pitch - 2.51),
            H = p.rand(0.94, 1.064) * (tall ? 8.25 : 4.55)
          const isMain =
            Math.min(Math.abs(X + 2955), Math.abs(X - 2955)) < 137 && Math.abs(Z - 844) < 201
          city.place(tall ? 'upper' : 'front', X, Z, W, H, 8, ang, p.rand(0.17, 0.844))
          shops.push({ x: X, z: Z, w: W, h: H, angle: ang, upper: tall, main: isMain })
        }
      }
      if (i) row(l, t, b, 1, true)
      if (i !== 2) row(r, t, b, -1, true)
      if (j) row(t, l, r, 1, false)
      if (j !== 2) row(b, l, r, -1, false)
      // A corner house is different from a linear shop: its upper gallery
      // addresses both roads. The other corners leave space for shade trees.
      for (const sx of [-1, 1])
        for (const sz of [-1, 1]) {
          const cornerX = sx === 1 ? l : r,
            cornerZ = sz === 1 ? t : b
          if (cornerX === x || cornerX === x + w || cornerZ === z || cornerZ === z + d) continue
          const frontX = cornerX + sx * 16.63,
            frontZ = cornerZ + sz * 16.57
          if (sx === sz) {
            const style = sx < 0 && cornerZ === 844
            city.place(
              'inn',
              frontX,
              frontZ,
              14.08,
              style ? 11.87 : 9.63,
              12.44,
              sx === 1 ? Math.PI : 0,
              style ? 0.693 : 0.41,
            )
          } else {
            city.place(
              'loft',
              frontX,
              frontZ,
              12.6,
              sz === 1 ? 7.32 : 8.32,
              9.77,
              sx > 0 ? -half : half,
              0.56,
            )
            grove(city, cornerX + sx * 10.95, cornerZ + sz * 10.91, sz === 1 ? 13 : 16)
          }
        }
      const a = (r - l - 54) / 7
      const s = (b - t - 56) / 10
      for (let u = 0; u < 7; u++)
        for (let v = 0; v < 10; v++) {
          const X = l + 27 + a * (u + 0.5),
            Z = t + 28 + s * (v + 0.5)
          if (p.rand() < 0.16) {
            grove(city, X, Z, p.rand(7.1, 14.5))
            continue
          }
          city.place(
            'home',
            X,
            Z - 6,
            p.rand(16, 24),
            p.rand(3.444, 5.09),
            p.rand(8, 11.2),
            0,
            p.rand(),
          )
          if (p.rand() < 0.685)
            city.place('home', X - 7, Z + 6, p.rand(10, 13), 3.79, 7.86, half, p.rand())
          if (p.rand() > 0.43) grove(city, X + 9, Z + 4, p.rand(6.9, 13.7))
          if (p.rand() < 0.71) city.place('garden', X, Z - 12.84, a * 0.885, 1.91, 0.51)
          if (u % 2 === 1)
            city.place('garden', X + a * 0.45, Z - 0.251, s * 0.867, 1.86, 0.48, half)
          if (i === 1 && j < 2 && v > 3 && u > 3 && p.rand() < 0.14)
            city.place('loft', X + 6, Z + 6, 11.4, 8, 7.1, Math.PI, 0.287)
        }
    }
  bazaar(p, shops, x < 0)
}

function avenues(city: Districts) {
  const { p } = city
  for (const e of p.ground.segments) {
    if (e.kind !== 'avenue' || e.w < 70) continue
    const ns = e.dx === 0
    const crossings = p.ground.segments.filter((s) => s.kind !== 'wall' && Boolean(s.dx) === ns)
    for (let i = 58; i < e.length - 52; i += p.rand(13, 22)) {
      const X = e.a[0] + (i * e.dx) / e.length,
        Z = e.a[1] + (i * e.dz) / e.length
      if (crossings.some((s) => Math.abs(ns ? Z - s.a[1] : X - s.a[0]) < s.w / 2 + 14)) continue
      for (const sign of [-1, 1]) {
        const n = sign * (e.w * 0.5 + (e.w === 127 ? 5.94 : -3) + p.rand(-0.64, 0.83))
        const x = X + (ns ? n : 0),
          z = Z + (ns ? 0 : n)
        if (!p.city.sites.some((f) => insideLot(f, x, z, 9)) && !p.ground.inApproach(x, z, 4))
          grove(city, x, z, p.rand(8.1, 14.74))
      }
    }
  }
}

export function buildCapital(p: Pen) {
  const g = surfaceAtlas(p)
  const city = new Districts(p, g)
  for (const f of p.city.sites) {
    if (['xishi', 'dongshi'].includes(f.id)) continue
    p.random(parseInt(revision([p.city.seed, f.id]), 36), () => sight(p, f))
  }
  shoreGallery(p)
  p.infill = true
  p.rng = randomSource(p.city.seed)
  precincts(city)
  p.random(p.city.seed + 251, () => palacePrecinct(city))
  p.random(p.city.seed + 172, () => taijiCourt(city))
  for (const zone of p.ground.plan.zones) {
    const [x, z, w, d] = zone.rect
    p.random(parseInt(revision([p.city.seed, x, z, zone.kind]), 36), () => {
      if (zone.kind === 'house') parcel(city, zone)
      else if (zone.kind === 'ward' || zone.kind === 'court') {
        if (Math.min(w, d) < 137) parcel(city, zone)
        else residential(city, zone)
      } else if (zone.kind === 'bazaar') {
        if (Math.abs(x + w / 2) === 3110 && z === 498.5 && w === 927 && d === 1031)
          market(city, zone)
        else parcel(city, zone)
      } else if (zone.kind === 'garden' || zone.kind === 'park' || zone.kind === 'forest') {
        for (let k = 0; k < (w * d) / 612; k++) {
          const X = p.rand(x, x + w),
            Z = p.rand(z, z + d)
          if (
            (Z < -4617 && Z > -4720 && X > 1947 && X < 2280) ||
            p.ground.wet(X, Z, 5) ||
            p.ground.inApproach(X, Z, 9) ||
            p.city.sites.some((f) => insideLot(f, X, Z, 6))
          )
            continue
          grove(city, X, Z, p.rand(5.7, 16.6))
        }
      }
    })
  }
  vigil(p)
  avenues(city)
  streetEdges(city)
  avenueside(p)
  verges(p)
  pondPlants(p)
  city.finish()
  layEarth(p, g)
  air(p)
  p.infill = false
  p.finish()
}
