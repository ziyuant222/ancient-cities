import * as T from 'three'
import { Joinery } from './joinery'

export { through } from './sections'

export class Animal extends Joinery {
  private handles: number[] = []
  mark(index: number) {
    while (this.handles.length < this.vertexCount) this.handles.push(index)
  }
  skin() {
    this.mark(0)
    const shape = this.finish()
    shape.setAttribute('joint', new T.Float32BufferAttribute(this.handles, 1))
    return shape
  }
}
