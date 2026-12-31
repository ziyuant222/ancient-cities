import { MeshoptEncoder as encode, MeshoptSimplifier as simplify } from 'meshoptimizer'
import { V, clamp } from './weave.mjs'
import { writeFileSync, mkdirSync } from 'node:fs'
await Promise.all([encode.ready, simplify.ready])

function normals(piece) {
  const { vertices: vs, indices } = piece
  const normals = vs.map(() => [0, 0, 0])
  for (let j = 0; j < indices.length; j += 3) {
    const i = indices[j],
      b = indices[j + 1],
      c = indices[j + 2],
      o = vs[i].p
    const n = V.cross(V.sub(vs[b].p, o), V.sub(vs[c].p, o))
    for (const id of [i, b, c]) normals[id] = V.add(normals[id], n)
  }
  for (let i = 0; i < vs.length; i++) {
    const normal = vs[i].normal ?? normals[i]
    if (Math.abs(V.len(normal) - 1) > 0.01 && vs[i].normal)
      throw Error('Degenerate normal in ' + piece.name)
    vs[i].normal = V.len(normal) < 1e-11 ? [0, 1, 0] : V.norm(normal)
  }
}
const CT = 32
// Vertex layout shared with scene/people/wardrobe.ts. Each row has up to four
// bone influences, and signed sub-centimetre deltas for lids and lips.
function vertex(d, o, { p, normal, kind, ao, move, w, uv, dye, detail }) {
  let pairs = Object.entries(w)
    .filter((q) => q[1] > 0.0001)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
  const sum = pairs.reduce((a, b) => a + b[1], 0)
  if (!sum || ![...p, ...normal, ...move, ...uv, ao, dye, detail, sum].every(Number.isFinite))
    throw Error(JSON.stringify({ p, normal, kind, ao, move, w, uv, dye, detail }))
  for (let j = 0; j < 3; j++) {
    const c = Math.round(p[j] * 22000)
    if (c < -18000 || c > 47535) throw Error('Vertex outside wardrobe bounds ' + p)
    d.setUint16(o + 2 * j, c + 18000, true)
    d.setInt8(o + 8 + j, Math.round(normal[j] * 127))
  }
  d.setUint8(o + 6, kind)
  d.setUint8(o + 7, Math.round(clamp(ao / 1.5) * 255))
  d.setUint8(o + 11, Math.round(clamp(detail) * 255))
  for (let j = 0; j < 2; j++) d.setUint16(o + 12 + j * 2, Math.round(clamp(uv[j]) * 65535), true)
  let left = 255
  for (let j = 3; j >= 0; j--) {
    if (!pairs[j]) continue
    const [bone, k] = pairs[j],
      q = j ? Math.round((255 * k) / sum) : left
    if (+bone < 0 || +bone >= 34 || q < 0) throw Error('Invalid skin')
    d.setUint8(o + 16 + j, +bone)
    d.setUint8(o + 20 + j, q)
    left -= q
  }
  for (let j = 0; j < 4; j++) d.setInt8(o + 24 + j, Math.round(clamp(move[j] * 8000, -127, 127)))
  d.setUint8(o + 28, Math.round(clamp(dye) * 255))
}
function pack(garment) {
  const { id, H, J, lip, eyes, fing, page, woman, age } = garment.actor
  const layers = [[], [], []],
    list = []
  for (const piece of garment.parts) {
    const { vertices: vs, indices, rate } = piece
    if (!indices.length) continue
    normals(piece)
    const pos = Float32Array.from(vs.flatMap((x) => x.p)),
      attr = Float32Array.from(vs.flatMap((x) => [...x.normal, ...x.uv]))
    const remap = new Map()
    const input = Uint32Array.from(indices)
    for (let j = 0; j < 3; j++) {
      if ((j === 2 && rate < 0.5) || (j === 1 && rate < 0.18)) continue
      let tris = input
      const goal = Math.max(6, Math.round((indices.length / 3) * [1, 0.205, 0.026][j] * rate)) * 3
      if (goal < input.length) {
        ;[tris] = simplify.simplifyWithAttributes(
          input,
          pos,
          3,
          attr,
          5,
          [0.012, 0.012, 0.012, 0.006, 0.006],
          null,
          goal,
          [0.006, 0.056, 0.36][j],
          ['Regularize'],
        )
      }
      for (const ix of tris) {
        if (!remap.has(ix)) {
          remap.set(ix, list.length)
          list.push(vs[ix])
        }
        layers[j].push(remap.get(ix))
      }
    }
  }
  const data = new Uint8Array(CT * list.length),
    view = new DataView(data.buffer)
  list.forEach((v, i) => vertex(view, CT * i, v))
  const index = Uint32Array.from(layers.flat())
  const v = encode.encodeGltfBuffer(data, list.length, CT, 'ATTRIBUTES')
  const f = encode.encodeGltfBuffer(new Uint8Array(index.buffer), index.length, 4, 'TRIANGLES')
  const rig = {
    id,
    H,
    J,
    lip,
    eyes,
    fing,
    page,
    woman,
    age,
    n: list.length,
    counts: layers.map((x) => x.length),
    v: v.length,
    f: f.length,
  }
  return { rig, v, f }
}
export function bundle(era, actors, dir = 'public/people') {
  const result = actors.map(pack)
  const header = Buffer.from(
    JSON.stringify({ version: 1, era, models: result.map((x) => x.rig) }, (_, x) =>
      typeof x === 'number' ? +x.toFixed(6) : x,
    ),
  )
  const size = Buffer.alloc(4)
  size.writeUInt32LE(header.length)
  mkdirSync(dir, { recursive: true })
  writeFileSync(
    dir + '/' + era + '.bin',
    Buffer.concat([size, header, ...result.flatMap((o) => [o.v, o.f])]),
  )
  for (const { rig: r } of result)
    console.log(
      era,
      r.id,
      r.n,
      r.counts.map((n) => n / 3).join('/'),
      Math.round((r.v + r.f) / 1024) + 'KiB',
    )
}
