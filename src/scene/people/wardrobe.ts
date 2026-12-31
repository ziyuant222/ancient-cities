import * as T from 'three'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'

export type Era = 'tang' | 'song' | 'qing'
export type Role =
  | 'shawl'
  | 'skirt'
  | 'lute'
  | 'weaver'
  | 'official'
  | 'guard'
  | 'porter'
  | 'boatman'
  | 'elder'
  | 'trader'
  | 'scribe'
export type Joint = [number, number, number]
export type Anatomy = {
  id: Role
  H: number
  J: Joint[]
  lip: Joint
  eyes: Joint[]
  fing: Joint[][]
  woman: boolean
  age: number
  page: number
}
type RecordHeader = Anatomy & { n: number; v: number; f: number; counts: number[] }
export type Body = Anatomy & { lod: T.BufferGeometry[] }
export type Wardrobe = Map<Role, Body>
const bundles = import.meta.glob('./bundles/*.bin', {
  query: '?url',
  import: 'default',
  eager: true,
}) as Record<string, string>

// Load only the city's period. Keep the compressed bytes when switching cities;
// each active scene owns and disposes its GPU buffers.
const cache = new Map<Era, Promise<ArrayBuffer>>()
export function wardrobe(era: Era) {
  let load = cache.get(era)
  if (!load) {
    const url = bundles['./bundles/' + era + '.bin']
    if (!url) throw Error('Missing cast for ' + era)
    load = fetch(url).then((r) => {
      if (!r.ok) throw Error(era + ' ' + r.status)
      return r.arrayBuffer()
    })
    cache.set(era, load)
  }
  return load.then(unpack).catch((error) => {
    cache.delete(era)
    throw error
  })
}
export async function unpack(buffer: ArrayBuffer) {
  await MeshoptDecoder.ready
  const length = new DataView(buffer).getUint32(0, true)
  const header = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, length))) as {
    version: number
    models: RecordHeader[]
  }
  if (header.version !== 1) throw Error('Unsupported cast format')
  const models: Wardrobe = new Map()
  let start = 4 + length
  for (const model of header.models) {
    const { n, v, f, counts } = model
    const bytes = new Uint8Array(n * 32)
    MeshoptDecoder.decodeGltfBuffer(bytes, n, 32, new Uint8Array(buffer, start, v), 'ATTRIBUTES')
    start += v
    const count = counts.reduce((s, i) => s + i, 0)
    const indices = new Uint32Array(count)
    MeshoptDecoder.decodeGltfBuffer(
      new Uint8Array(indices.buffer),
      count,
      4,
      new Uint8Array(buffer, start, f),
      'TRIANGLES',
    )
    start += f
    const xyz = new Float32Array(n * 3),
      normal = new Int8Array(n * 3),
      uv = new Uint16Array(n * 2)
    const bones = new Uint8Array(n * 4),
      weights = new Uint8Array(n * 4),
      info = new Uint8Array(n * 4),
      move = new Int8Array(n * 4)
    const d = new DataView(bytes.buffer)
    for (let i = 0; i < n; i++) {
      const o = 32 * i
      for (let j = 0; j < 3; j++) {
        xyz[3 * i + j] = (d.getUint16(o + j * 2, true) - 18000) / 22000
        normal[3 * i + j] = d.getInt8(o + 8 + j)
      }
      uv[2 * i] = d.getUint16(o + 12, true)
      uv[2 * i + 1] = d.getUint16(o + 14, true)
      info[4 * i] = bytes[o + 6]
      info[4 * i + 1] = bytes[o + 7]
      info[4 * i + 2] = bytes[o + 11]
      info[4 * i + 3] = bytes[o + 28]
      for (let j = 0; j < 4; j++) {
        bones[4 * i + j] = bytes[o + 16 + j]
        weights[4 * i + j] = bytes[o + 20 + j]
        move[4 * i + j] = d.getInt8(o + 24 + j)
      }
    }
    const attributes = {
      position: new T.BufferAttribute(xyz, 3),
      normal: new T.BufferAttribute(normal, 3, true),
      uv: new T.BufferAttribute(uv, 2, true),
      joints: new T.BufferAttribute(bones, 4),
      shares: new T.BufferAttribute(weights, 4, true),
      fabric: new T.BufferAttribute(info, 4),
      expression: new T.BufferAttribute(move, 4),
    }
    let begin = 0
    const index = new T.BufferAttribute(indices, 1)
    const lod = counts.map((size, i) => {
      const geo = new T.BufferGeometry()
      geo.name = model.id + '-' + i
      for (const [name, b] of Object.entries(attributes)) geo.setAttribute(name, b)
      geo.setIndex(index)
      geo.setDrawRange(begin, size)
      begin += size
      return geo
    })
    models.set(model.id, { ...model, lod })
  }
  if (start !== buffer.byteLength) throw Error('Incomplete wardrobe')
  return models
}
