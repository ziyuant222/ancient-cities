// Extract the face UV island and one hand only. No MakeHuman application
// source is required. See public/film/SOURCES.md for CC0 files & versions.
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { MeshoptSimplifier as opt } from 'meshoptimizer'
import { Vector3 } from 'three'

const folder = process.argv[2]
if (!folder)
  throw Error('node scripts/profiles.mjs <local directory with base.obj, targets and core.zip>')
const read = (name) => readFileSync(join(folder, name), 'utf8').split(/\r?\n/)
const names = ['asian-male-young', 'asian-female-young', 'asian-male-old', 'caucasian-male-young']
const skins = ['young_asian_male', 'young_asian_female', 'old_asian_male', 'young_caucasian_male']
const original = [],
  uv = [],
  parts = new Map()
let name
for (const row of read('base.obj')) {
  const [token, ...a] = row.trim().split(/\s+/)
  if (token === 'v') original.push(new Vector3(...a.map(Number)))
  if (token === 'vt') uv.push(a.map(Number))
  if (token === 'g') {
    name = a[0]
    parts.set(name, [])
  }
  if (token === 'f') parts.get(name).push(a.map((x) => x.split('/').map((v) => Number(v) - 1)))
}
const body = parts.get('body')
function island(accept) {
  const owner = new Map()
  // Find connected components by UV index so seams separate ears, eyes and mouth interiors.
  for (const face of body) {
    if (!face.every(([i, t]) => accept(original[i], ...uv[t]))) continue
    let group = [face]
    const neighbors = new Set(face.map(([, t]) => owner.get(t)))
    for (const other of neighbors) {
      if (!other || other === group) continue
      if (group.length < other.length) {
        const save = group
        group = other
        merge(save)
      } else merge(other)
      function merge(add) {
        group.push(...add)
        for (const q of add) for (const [, j] of q) owner.set(j, group)
      }
    }
    for (const [, j] of face) owner.set(j, group)
  }
  return [...new Set(owner.values())].sort((a, b) => b.length - a.length)[0]
}
const faces = island((p, u, v) => u > 0.638 && v > 0.146 && v < 0.818 && p.y > 4.28)
const hands = island((p, u, v) => p.x > 3 && u > 0.55 && v < 0.22)
if (faces.length !== 3116 || hands.length < 1460)
  throw Error('Unexpected geometry revision ' + faces.length + ' ' + hands.length)
await opt.ready
const pack = (a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString('base64')
function simplify(quads, convert, target) {
  const keys = new Map(),
    positions = [],
    attrs = [],
    indices = []
  for (const quad of quads) {
    for (const id of [0, 1, 2, 0, 2, 3]) {
      const [i, t] = quad[id]
      if (!keys.has(t)) {
        keys.set(t, keys.size)
        positions.push(...convert(i).toArray())
        const [x, y] = uv[t]
        attrs.push((x * 2048 - 1304) / 736, (y * 2048 - 296) / 1384)
      }
      indices.push(keys.get(t))
    }
  }
  const [kept] = opt.simplifyWithAttributes(
    new Uint32Array(indices),
    new Float32Array(positions),
    3,
    new Float32Array(attrs),
    2,
    [0.05, 0.05],
    null,
    target * 3,
    0.05,
  )
  const [remap, size] = opt.compactMesh(kept)
  const coords = new Int16Array(size * 5)
  for (let i = 0; i < remap.length; i++) {
    const k = remap[i]
    if (k >= size) continue
    for (let j = 0; j < 3; j++) coords[5 * k + j] = Math.round(positions[i * 3 + j] * 85000)
    if (quads === faces)
      for (let j = 0; j < 2; j++) coords[5 * k + 3 + j] = Math.round(attrs[2 * i + j] * 30000)
  }
  console.log(target, 'triangles', kept.length / 3, 'vertices', size)
  return { v: pack(coords), f: pack(new Uint16Array(kept)) }
}
function prepare(name) {
  const v = original.map((q) => q.clone())
  for (const row of read(name + '.target')) {
    if (!/^\d/.test(row)) continue
    const [i, x, y, z] = row.split(/\s+/).map(Number)
    v[i].add(new Vector3(x, y, z))
  }
  function center(j) {
    const ids = new Set(
      parts
        .get('joint-' + j)
        .flat()
        .map((a) => a[0]),
    )
    return Array.from(ids)
      .reduce((a, k) => a.add(v[k]), new Vector3())
      .divideScalar(ids.size)
  }
  const eye = center('l-eye'),
    base = new Vector3(0, eye.y, center('head').z)
  // Keep distinct jaw, ear, cheek and forehead contours in metres.
  const point = (i) => v[i].clone().sub(base).multiplyScalar(0.1)
  const joint = eye.clone().sub(base).multiplyScalar(0.1)
  const head = simplify(faces, point, 2130)
  const far = simplify(faces, point, 245)
  return { head, far, eye: joint.toArray().map((f) => +f.toFixed(5)), v, center }
}
const people = names.map(prepare)
const { center, v } = people[0]
const wrist = center('l-hand'),
  Y = wrist.clone().sub(center('l-finger-3-1')).normalize()
const Z = center('l-finger-2-1').sub(center('l-finger-5-1')).normalize()
const X = new Vector3().crossVectors(Y, Z).normalize()
Z.crossVectors(X, Y)
const hand = simplify(
  hands,
  (i) => {
    const d = v[i].clone().sub(wrist).multiplyScalar(0.1)
    return new Vector3(X.dot(d), Y.dot(d), Z.dot(d))
  },
  552,
)
const data = { faces: people.map(({ head, far, eye }) => ({ head, far, eye })), hand }
const tmp = mkdtempSync(join(tmpdir(), 'capital-'))
try {
  const input = []
  for (const skin of skins) {
    const file = join(tmp, skin + '.png')
    const bytes = execFileSync(
      'unzip',
      ['-p', join(folder, 'core.zip'), 'skins/' + skin + '/*png'],
      { maxBuffer: 32 * 1024 * 1024 },
    )
    if (bytes.readUInt32BE(16) !== 2048 || bytes.readUInt32BE(20) !== 2048)
      throw Error('bad map size')
    writeFileSync(file, bytes)
    input.push('-i', file)
  }
  const atlas = skins
    .map((_, i) => `[${i}:v]crop=736:1384:1304:368,scale=384:722:flags=lanczos[c${i}]`)
    .join(';')
  execFileSync('ffmpeg', [
    '-loglevel',
    'error',
    '-y',
    ...input,
    '-filter_complex',
    atlas + ';[c0][c1]hstack[a];[c2][c3]hstack[b];[a][b]vstack',
    '-frames:v',
    '1',
    join(tmp, 'faces.png'),
  ])
  execFileSync('cwebp', [
    '-quiet',
    '-q',
    '91',
    join(tmp, 'faces.png'),
    '-o',
    'public/film/faces.webp',
  ])
  writeFileSync('src/scene/tang/profiles.json', JSON.stringify(data) + '\n')
} finally {
  rmSync(tmp, { recursive: true, force: true })
}
