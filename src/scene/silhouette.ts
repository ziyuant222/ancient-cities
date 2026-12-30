import * as T from 'three'
export type XYZ = [number, number, number]
export type Ring = [number, number, number, number] // forward distance, centre height, width and depth radii
export function skin(tone: string, roughness = 0.73, metalness = 0) {
  return new T.MeshStandardMaterial({ color: tone, roughness, metalness })
}
export function solid(group: T.Object3D, g: T.BufferGeometry, m: T.Material, xyz: XYZ = [0, 0, 0]) {
  const mesh = new T.Mesh(g, m)
  mesh.position.set(...xyz)
  mesh.receiveShadow = true
  group.add(mesh)
  return mesh
}
const ball = new T.SphereGeometry(1, 28, 18)
export function oval(
  group: T.Object3D,
  m: T.Material,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
) {
  const mesh = solid(group, ball, m, [x, y, z])
  mesh.scale.set(w, h, d)
  return mesh
}
export function cord(group: T.Object3D, m: T.Material, r: number, ...path: XYZ[]) {
  return solid(
    group,
    new T.TubeGeometry(
      new T.CatmullRomCurve3(path.map((p) => new T.Vector3(...p))),
      Math.max(8, path.length * 4),
      r,
      8,
      false,
    ),
    m,
  )
}
export function loft(rings: Ring[], steps = 42, radial = 32) {
  const g = new T.BufferGeometry()
  const P: number[] = [],
    uv: number[] = [],
    I: number[] = []
  const axis = new T.CatmullRomCurve3(rings.map(([x, y]) => new T.Vector3(0, y, -x)))
  const shape = new T.CatmullRomCurve3(rings.map(([, , r, h]) => new T.Vector3(r, h, 0)))
  for (let j = 0; j <= steps; j++) {
    const t = j / steps,
      v = axis.getPoint(t),
      r = shape.getPoint(t)
    for (let k = 0; k <= radial; k++) {
      const a = (k / radial) * 2 * Math.PI
      P.push(r.x * Math.sin(a), v.y + r.y * Math.cos(a), v.z)
      uv.push(k / radial, t)
      const i = P.length / 3 - 1
      if (j * k) {
        const prev = i - radial - 1
        I.push(i, prev - 1, prev, i, i - 1, prev - 1)
      }
    }
  }
  g.setAttribute('position', new T.Float32BufferAttribute(P, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(I)
  g.computeVertexNormals()
  return g
}
