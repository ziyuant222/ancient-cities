import * as T from 'three'
import type { Body } from './wardrobe'
import { socket } from './movement'

const up = new T.Vector3(0, 1, 0)
export class Props {
  private bowl: T.InstancedMesh<T.LatheGeometry, T.MeshStandardMaterial>
  private pole: T.InstancedMesh<T.CylinderGeometry, T.MeshStandardMaterial>
  private left = new T.Vector3()
  private right = new T.Vector3()
  private item = new T.Object3D()
  constructor(group: T.Group, limit: number) {
    // Continuous wall, foot ring, lip and hollow glazed interior.
    const foot = [
      [0.001, -0.032],
      [0.028, -0.032],
      [0.0295, -0.037],
      [0.034, -0.037],
      [0.034, -0.028],
      [0.051, -0.021],
      [0.071, -0.004],
      [0.082, 0.013],
      [0.086, 0.031],
      [0.087, 0.035],
      [0.086, 0.037],
      [0.083, 0.037],
      [0.082, 0.033],
      [0.08, 0.021],
      [0.071, 0.002],
      [0.06, -0.009],
      [0.04, -0.018],
      [0.021, -0.02],
      [0.001, -0.02],
    ]
    this.bowl = new T.InstancedMesh(
      new T.LatheGeometry(
        foot.map((p) => new T.Vector2(p[0], p[1])),
        42,
      ),
      new T.MeshStandardMaterial({ color: 0xa4bfad, roughness: 0.28, side: T.DoubleSide }),
      limit,
    )
    this.pole = new T.InstancedMesh(
      new T.CylinderGeometry(0.019, 0.024, 4.65, 10),
      new T.MeshStandardMaterial({ color: 0x83613a, roughness: 0.85 }),
      limit,
    )
    for (const m of [this.bowl, this.pole]) {
      m.count = 0
      m.frustumCulled = false
      m.castShadow = true
      m.receiveShadow = true
      m.instanceMatrix.setUsage(T.DynamicDrawUsage)
      group.add(m)
    }
  }
  begin() {
    this.bowl.count = this.pole.count = 0
  }
  attach(row: boolean, body: Body, joints: Float32Array, root: T.Matrix4) {
    const { item, left, right } = this
    const hand = row ? this.pole : this.bowl
    if (row) {
      socket(left, joints, 9, body.fing[0][0]).applyMatrix4(root)
      socket(right, joints, 13, body.fing[1][0]).applyMatrix4(root)
      // The upper hand holds the pole. Extend the other end down past the hull.
      item.position.copy(left)
      right.sub(left).normalize()
      item.position.addScaledVector(right, 1.245)
      item.quaternion.setFromUnitVectors(up, right)
    } else {
      const j = 22 * 12
      const p = joints
      item.matrix.set(
        p[j],
        p[j + 1],
        p[j + 2],
        p[j + 3],
        p[j + 4],
        p[j + 5],
        p[j + 6],
        p[j + 7],
        p[j + 8],
        p[j + 9],
        p[j + 10],
        p[j + 11],
        0,
        0,
        0,
        1,
      )
      item.matrix.premultiply(root)
      hand.setMatrixAt(hand.count++, item.matrix)
      return
    }
    item.updateMatrix()
    hand.setMatrixAt(hand.count++, item.matrix)
  }
  finish() {
    for (const m of [this.bowl, this.pole]) {
      m.visible = m.count !== 0
      if (!m.visible) continue
      m.instanceMatrix.clearUpdateRanges()
      m.instanceMatrix.addUpdateRange(0, 16 * m.count)
      m.instanceMatrix.needsUpdate = true
    }
  }
  dispose() {
    for (const m of [this.bowl, this.pole]) {
      m.removeFromParent()
      m.geometry.dispose()
      m.material.dispose()
      m.dispose()
    }
  }
}
