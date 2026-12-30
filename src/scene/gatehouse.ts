import type { Site } from '../types'
import type { Pen } from './pen'
import { balustrade, corridor, hall, pavilion, roof, sides } from './architecture'
import { portalSize, ramps, gateDetail, passages } from './tang/gates'
import { tint } from './geometry'

// Keep walls and the horse's footprint derived from the same plan.
function pier(
  p: Pen,
  x: number,
  z: number,
  w: number,
  d: number,
  h: number,
  face: string,
  material: 'rammed' | 'brick' | 'clay',
) {
  p.box(x, h / 2, z, w, h, d, face, 0, material)
  p.block(x, z, w, d)
}

// A half-round vault carved through a rectangular wall. The individual face
// stones around the opening are radial, not an ordinary horizontal brick bond.
function vault(
  p: Pen,
  x: number,
  z: number,
  w: number,
  d: number,
  angle: number,
  face: string,
  grey: boolean,
  northOnly = false,
) {
  const h = 10 - w
  p.at(x, 0, z, angle, 1, () => {
    p.add('barrel', 0, h + w / 2, 0, w, w, d, face, 0, grey ? 'brick' : 'clay')
    p.detail(1, () => {
      const stone = grey ? '#968f80' : '#ac967a'
      const blocks = 21
      const r = w * 0.5 + 0.169
      for (const side of sides) {
        if (northOnly && side === 1) continue
        const Z = side * (d / 2 + 0.045)
        for (const sign of sides) {
          p.box(sign * r, h * 0.5, Z, 0.38, h, 0.15, stone, 0, 'ashlar')
          p.box(sign * r, h - 0.011, Z, 0.55, 0.167, 0.2, stone, 0, 'rock')
        }
        for (let i = 0; i < blocks; i++) {
          const theta = ((i + 0.5) * Math.PI) / blocks
          p.add(
            'cube',
            Math.cos(theta) * r,
            h + Math.sin(theta) * r,
            Z,
            0.395,
            (Math.PI * r) / blocks,
            0.18,
            tint(stone, i % 2 ? 1 : 0.89),
            0,
            'rock',
            0,
            theta,
          )
        }
      }
    })
  })
}

// The south-facing mouths of the Meridian Gate are square-headed.
// Only the north elevation exposes the circular vault.
function squareMouth(p: Pen, x: number, z: number, w: number, d: number, angle: number) {
  const color = '#a59577',
    wood = '#72291c'
  p.at(x, 0, z, angle, 1, () => {
    p.box(0, 7.85, 0, w, 4.3, d, p.palette.wall, 0, 'clay')
    for (const s of sides) {
      p.box(s * (w * 0.5 + 0.18), 2.87, d * 0.5, 0.41, 5.74, 0.24, color, 0, 'ashlar')
      p.box(s * (w * 0.5 - 0.063), 2.87, d * 0.5 - 0.23, 0.15, 5.74, 0.41, wood, 0, 'lacquer')
    }
    p.box(0, 5.79, d * 0.5, w + 0.94, 0.32, 0.27, color, 0, 'rock')
    p.box(0, 6.4, d * 0.5, w + 0.76, 0.9, 0.27, wood, 0, 'lacquer')
    p.box(0, 6.95, d * 0.5, w + 1, 0.27, 0.38, color, 0, 'rock')
    p.box(0, 6.37, d * 0.5 + 0.136, 2.27, 0.57, 0.1, '#473629', 0, 'timber')
  })
}

// The two outer passages of the Meridian Gate turn in the projecting wings.
// From the south only the three central portals are seen straight on.
function wings(p: Pen, offset: number, door: number, face: string) {
  const inner = offset - door / 2 - 3.2,
    outer = offset + door / 2 + 4.38
  const span = outer - inner,
    mid = (outer + inner) / 2
  for (const side of sides) {
    const block = (left: number, right: number, start: number, end: number) =>
      pier(
        p,
        (side * (right + left)) / 2,
        (start + end) / 2,
        right - left,
        end - start,
        10,
        face,
        'clay',
      )
    block(inner, offset - door * 0.5, 7, 10.25)
    block(offset + door * 0.5, outer, 7, 15.75)
    block(inner, outer, 15.75, 36)
    vault(p, side * offset, 8.625, door, 3.25, 0, face, false, true)
    squareMouth(p, side * (inner + 1.6), 13, door, 3.2, -side * Math.PI * 0.5)
    p.box(side * offset, 8.615, 13, door, 2.77, 5.5, face)
    p.box(side * mid, 10.01, 21.5, span + 0.37, 0.61, 29.21, p.palette.stone, 0, 'ashlar')
    corridor(p, side * mid, 10.27, 16, 34, Math.PI / 2)
    for (const z of [-2.5, 31.3]) p.at(side * mid, 10.28, z, 0, 1.15, () => pavilion(p, 10))
  }
}

// Tang ward entrance. Here the gate is a small break in a rammed-earth
// enclosure with a watercourse outside. None of the palace tower is reused.
function wardDoor(p: Pen, f: Site, bays: number) {
  const c = p.palette
  for (const s of sides) {
    pier(p, s * 22.16, 0, 36.92, 2.82, 5.6, '#b99d72', 'rammed')
    p.box(s * 22.16, 5.68, 0, 37.22, 0.33, 3.11, '#625a48', 0, 'rock')
    for (const z of [-1.68, 1.68]) {
      p.post(s * 3.94, 3.87, z, 0.63, 7.74, c.wood)
      p.post(s * 3.94, 0.17, z, 0.84, 0.34, c.stone)
    }
    p.box(s * 3.49, 3.22, 0, 0.33, 6.44, 3.35, '#79432a', 0, 'timber')
  }
  p.box(0, 7.36, 0, 9.94, 1.16, 4.65, c.wood)
  for (let k = 0; k <= bays; k++) p.box((k / bays - 0.5) * 7.88, 7.9, 0, 0.58, 0.69, 6.6, c.wood)
  roof(p, 8.19, 12.5, 8.9, 2.74, c.roof, 'gable', false)
  if ((f.levels ?? 1) > 1) roof(p, 10.12, 9.85, 6.44, 2.11, c.roof, 'gable', false)
  const points = [
    [-30, 6.6],
    [30, 6.6],
    [30, 10.43],
    [-30, 10.43],
  ]
  p.ground.ponds.push(
    points.map(([x, z]) => {
      const [X, , Z] = p.world(x, 0, z)
      return [X, Z]
    }),
  )
  p.at(0, 0, 8.5, 0, 1, () => {
    const b = p.base
    p.ground.bridges.push({
      x: b.x,
      z: b.z,
      width: b.s * 9,
      len: b.s * 5.3,
      angle: b.a,
      high: () => b.y + 0.78 * b.s,
    })
    p.box(0, 0.658, 0, 9, 0.35, 5.3, '#918575', 0, 'brick')
    for (const s of sides) {
      p.box(0, 0.41, 2.28 * s, 9, 0.82, 0.82, '#817362', 0, 'brick')
      p.box(4.34 * s, 0.94, 0, 0.33, 0.39, 5.37, '#918575', 0, 'brick')
    }
  })
  p.shadow(0, 0, 15, 8)
}

function xuandeWings(p: Pen) {
  const c = p.palette
  // A recessed forecourt. Dimensions and distances are compressed. Use the
  // scroll interpretation for side roofs, the bell relief for the main bays.
  for (const side of sides) {
    const phi = -side * Math.atan2(8, 15)
    pier(p, side * 33.5, 7.9, 12, 11.2, 10, '#8c7962', 'brick')
    // The diagonal gallery overlaps the end of the gate platform. Support the
    // overhang with beams above the opening, leaving the fifth passage clear.
    p.at(side * 25.4, 9.8, 4.4, phi, 1, () => p.box(0, 0, 0, 17.5, 0.72, 5.62, c.beam))
    corridor(p, side * 25.4, 10.15, 4.4, 17.5, phi)
    p.at(side * 33.5, 10.15, 8, 0, 1, () => hall(p, 10.3, 8.37, 6.34, 3, 1))
    pier(p, side * 33.5, 20.5, 5.62, 15, 10, '#8e7d6a', 'brick')
    corridor(p, side * 33.5, 10.15, 20.5, 16, Math.PI / 2)
    pier(p, side * 33.5, 32, 11.6, 10.56, 10, '#8c7962', 'brick')
    p.box(side * 33.5, 10.2, 32, 12.35, 0.59, 11.36, c.stone, 0, 'rock')
    p.at(side * 33.5, 10.49, 32, 0, 1, () => hall(p, 9.86, 7.38, 6.73, 3))
    p.detail(1, () => balustrade(p, side * 33.5, 10.5, 37.4, 11.27, 0, c.red))
  }
}

export function gate(p: Pen, f: Site, bays: number) {
  const before = p.palette
  const beijing = p.city.id === 'beijing',
    tang = p.city.id === 'changan'
  const song = p.city.id === 'bianjing' && f.id === 'xuande'
  const n = f.passages ?? 3
  if (tang && f.id === 'anren' && n === 1) {
    wardDoor(p, f, bays)
    return
  }
  if (song) p.palette = { ...before, red: '#a63c27', beam: '#8d3325', gold: '#cc8e66' }
  const [baseW, d, standardDoor] = portalSize(p.city.extent ? f.id : '')
  const door = standardDoor
  const pal = p.palette,
    h = 10
  const wumen = beijing && f.id === 'wumen' && n === 5
  const cityGate = beijing && ['zhengyang', 'yongding'].includes(f.id)
  const face = cityGate ? '#74716a' : song ? '#927f69' : pal.wall
  const mat = cityGate || song ? 'brick' : beijing ? 'clay' : 'rammed'
  // Match the five northern portals to the inner bridges and the five openings
  // of Tian'anmen to the central five outer bridges, independently of bay count.
  const W = wumen
    ? 6 * 17 * 0.59 - door
    : beijing && f.id === 'tianan' && n === 5
      ? 6 * 17 * 0.68 - door
      : baseW
  const width = (W - n * door) / (n + 1)
  const entries = passages(p.city.extent ? f.id : '', n, W, door)
  let end = -W / 2
  for (let i = 0; i <= n; i++) {
    const start = i < n ? entries[i].x - entries[i].door * 0.5 : W / 2
    pier(p, (start + end) * 0.5, 0, start - end, d, h, face, mat)
    if (i === n) break
    const { x: X, door } = entries[i]
    end = X + door * 0.5
    if (p.city.extent && f.id === 'chengtian')
      p.box(X, 0.073, 0, door, 0.101, d + 0.22, '#95826a', 0, 'ashlar')
    if (beijing) {
      if (wumen) {
        const central = i > 0 && i < n - 1
        vault(p, X, central ? -1.04 : 0, door, central ? d - 2.08 : d, 0, face, false, true)
        if (central) squareMouth(p, X, d / 2 - 1.04, door, 2.08, 0)
      } else vault(p, X, 0, door, d, 0, face, cityGate)
      continue
    }
    p.box(X, h - 1.3, 0, door, 2.6, d, face, 0, mat)
    p.box(X, 7.37, 0, door, 0.5, d + 0.37, pal.wood)
    const wood = song ? pal.red : pal.wood
    for (const s of sides) {
      const end = X + s * (door / 2 - 0.18)
      p.box(end, 3.56, 0, 0.34, 7.12, d + 0.34, wood)
      p.detail(1, () => {
        if (tang) {
          for (let j = 0; j <= Math.ceil(d / 1.6); j++)
            p.post(end, 3.48, (d - 0.221) * (j / Math.ceil(d / 1.6) - 0.5), 0.418, 6.96, wood)
        } else if (song) {
          // Open leaves folded against the jambs.
          p.box(end - s * 0.16, 3.61, 3.52, 0.23, 6.98, 4.12, wood, 0, 'lacquer')
          for (let j = 0; j < 8; j++)
            for (let k = 0; k < 5; k++)
              p.add(
                'ball',
                end - s * 0.31,
                0.57 + j * 0.864,
                1.91 + k * 0.78,
                0.153,
                0.18,
                0.18,
                '#d29c43',
                0,
                'bronze',
              )
        }
        for (const z of [-d / 2 + 0.08, d / 2 - 0.08]) p.box(end, 3.62, z, 0.57, 7.24, 0.51, wood)
      })
    }
    for (let j = -2; j <= 2; j++)
      p.box(X, 6.99, (d * 0.25 + 0.02) * j, door + 0.62, 0.38, 0.44, wood)
  }
  p.box(0, h, 0, W + 0.56, 0.57, d + 0.58, pal.stone)
  if (p.city.extent) {
    ramps(p, f, W, d, h)
    gateDetail(p, f, d, entries)
  }
  const w = Math.min(f.id === 'danfeng' ? 57 : 48, bays * (f.id === 'danfeng' ? 6.25 : 5.15))
  if (cityGate && (f.levels ?? 2) > 1) {
    p.at(0, h + 0.29, 0, 0, 1, () => hall(p, w, 12.6, 6.51, bays, 1))
    p.at(0, h + 7.94, 0, 0, 1, () => hall(p, w * 0.917, 11.42, 5.54, bays, 2))
  } else
    p.at(0, h + 0.29, 0, 0, 1, () =>
      hall(
        p,
        w,
        f.id === 'danfeng' ? 21.3 : 11.9,
        f.id === 'danfeng' ? 9.86 : 7.57,
        bays,
        f.levels ?? 2,
      ),
    )
  for (const s of sides)
    p.detail(1, () =>
      balustrade(p, 0, h + 0.3, s * (d / 2 + 0.08), song ? 39 : W, 0, song ? pal.red : pal.stone),
    )
  if (wumen) {
    wings(p, 2 * (width + door), door, face)
    for (const s of sides) pier(p, s * (W / 2 + 3.93), 0, 7.9, 5, 6, '#736e62', 'brick')
  }
  if (song) xuandeWings(p)
  p.shadow(0, 0, 86, 32)
  p.palette = before
}
