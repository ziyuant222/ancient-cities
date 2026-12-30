import * as T from 'three'
import { skin, solid, loft, oval, cord } from './silhouette'
import { randomSource } from './geometry'

/** Primary feathers follow the wrist and flex a little later than the leading edge.
 * Wear and barb lines are defined in feather space, independent of screen resolution. */
function plumage() {
  const rand = randomSource(4042)
  const vertices: number[] = [],
    colors: number[] = [],
    indices: number[] = [],
    tex: number[] = []
  const quill = (
    x: number,
    z: number,
    X: number,
    Z: number,
    w: number,
    y: number,
    ink: number,
    curve: number,
  ) => {
    const W = X - x,
      L = Z - z,
      D = Math.hypot(W, L)
    const color = new T.Color(ink === 0 ? '#eee4ce' : ink === 1 ? '#171d23' : '#aba89f')
    color.multiplyScalar(0.74 + 0.27 * rand())
    for (let i = 0; i <= 14; i++) {
      const s = i / 14
      for (let j = 0; j <= 6; j++) {
        const t = j / 3 - 1
        const a =
          w * t * (0.38 + Math.pow(Math.sin(Math.PI * s ** 1.44), 0.64) * 0.62) * (1 - s ** 15)
        const u = x + s * W - (a * L) / D + curve * s * (1 - s)
        const v = z + s * L + (a * W) / D
        const h = y + 0.023 * Math.sin(Math.PI * s) - s * s * 0.026 - 0.011 * t * t + 0.005 * t
        const k = vertices.length / 3,
          gloss = 0.74 + 0.25 * s + 0.086 * Math.cos(t * 2.3)
        vertices.push(u, h, v)
        tex.push(t, s)
        colors.push(color.r * gloss, color.g * gloss, color.b * gloss)
        if (i * j) indices.push(k - 8, k - 7, k, k - 8, k, k - 1)
      }
    }
  }
  for (let i = 0; i < 24; i++) {
    const t = i / 23
    const a = t * 0.71 + 0.074
    const tip = 0.077 + t * 0.88
    quill(
      a,
      -0.124 - 0.106 * Math.sin(t * 2.68),
      tip,
      0.241 + 0.171 * Math.sin(3.33 * t) - 0.092 * t,
      0.074 - t * 0.017,
      0.004,
      0.99 > t && t > 0.14 ? 1 : 0,
      -0.087,
    )
  }
  for (let i = 0; i < 11; i++) {
    const t = i / 10
    quill(
      0.553 + t * 0.182,
      -0.162 - 0.081 * t,
      0.793 + 0.384 * Math.sin(t * 1.92),
      0.309 - 0.434 * t - 0.029 * Math.sin(t * 4),
      0.068 - t * 0.024,
      0.012 + i * 0.00039,
      i < 6 ? 1 : 0,
      0.091,
    )
  }
  for (let row = 0; row < 4; row++) {
    for (let i = 0; i < 31; i++) {
      const t = i / 30,
        x = 0.038 + t * 0.739
      const z = -0.145 - 0.135 * Math.sin(t * 1.96)
      const end = (0.206 - 0.081 * row) * (0.76 + 0.24 * Math.sin(3.1 * t))
      quill(
        x,
        z,
        x + 0.011 + t * (0.29 - 0.034 * row),
        end - 0.214 * t * t + 0.038 * rand(),
        0.053 - 0.012 * t,
        0.023 + row * 0.0107 + 0.003 * rand(),
        0,
        -0.037,
      )
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(tex, 2))
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  g.setIndex(indices)
  g.computeVertexNormals()
  g.boundingSphere = new T.Sphere(new T.Vector3(), 2)
  return g
}
export class Crane {
  group = new T.Group()
  private neck = new T.Group()
  private wings = { value: new T.Vector3() }
  constructor() {
    const body = this.group,
      white = skin('#ece6d5', 0.74),
      black = skin('#1a1e20', 0.61)
    const scarlet = skin('#bb2918', 0.74),
      bone = skin('#bda471', 0.58)
    solid(
      body,
      loft([
        [-0.364, -0.045, 0.009, 0.008],
        [-0.19, -0.018, 0.09, 0.068],
        [0.05, -0.004, 0.117, 0.128],
        [0.155, 0.0, 0.101, 0.114],
        [0.237, 0.013, 0.041, 0.056],
        [0.258, 0.015, 0.002, 0.003],
      ]),
      white,
    )
    body.add(this.neck)
    const neck = this.neck
    cord(
      neck,
      black,
      0.037,
      [0, 0.012, -0.144],
      [0, 0.063, -0.281],
      [0, 0.062, -0.473],
      [0, 0.076, -0.625],
      [0, 0.121, -0.706],
    )
    cord(
      neck,
      white,
      0.024,
      [0, 0.066, -0.131],
      [0, 0.084, -0.282],
      [0, 0.079, -0.476],
      [0, 0.096, -0.619],
      [0, 0.124, -0.724],
    )
    oval(neck, black, 0, 0.101, -0.726, 0.05, 0.044, 0.071)
    oval(neck, scarlet, 0, 0.141, -0.732, 0.033, 0.012, 0.042)
    solid(
      neck,
      loft(
        [
          [0.754, 0.104, 0.032, 0.023],
          [0.799, 0.103, 0.021, 0.016],
          [0.925, 0.097, 0.001, 0.001],
        ],
        15,
        12,
      ),
      bone,
    )
    const glider = new T.MeshStandardMaterial({
      side: T.DoubleSide,
      vertexColors: true,
      roughness: 0.83,
    })
    glider.onBeforeCompile = (shader) => {
      shader.uniforms.beat = this.wings
      shader.vertexShader =
        `uniform vec3 beat;
     varying vec2 feather;
     vec3 wing(vec3 p){
       float t=max(.0,p.x-.067);
       float flex=beat.x;
       float wrist=beat.y;
       float v=smoothstep(.46,1.17,t);
       float b=t*min(1.,.542/max(.001,t));
       float r=t-b;
       float tip=flex+wrist;
       float y=sin(flex)*b+r*sin(tip)+sin(t*3.)*.055;
       y+=p.z*beat.z*(.65*smoothstep(.02,.68,t)+.18);
       float x=.067+cos(flex)*b+r*cos(tip);
       return vec3(x,p.y+y,p.z+v*.037*beat.z);
     }
    ` +
        shader.vertexShader
          .replace('#include <begin_vertex>', `vec3 transformed=wing(position);feather=uv;`)
          .replace(
            '#include <beginnormal_vertex>',
            `
      #include <beginnormal_vertex>
      float a=beat.x+beat.y*smoothstep(.56,.77,position.x);
      objectNormal.xy=mat2(cos(a),sin(a),-sin(a),cos(a))*objectNormal.xy;`,
          )
      shader.fragmentShader =
        'varying vec2 feather;\n' +
        shader.fragmentShader.replace(
          '#include <color_fragment>',
          `
     #include <color_fragment>
     float s=abs(feather.x),v=feather.y;
     diffuseColor.rgb*=.89+.095*sin(v*237.-s*17.)+.18*(1.-smoothstep(.0,.04,s))+.09*v;
     diffuseColor.rgb*=mix(.73,1.,smoothstep(.0,.67,v));`,
        )
    }
    const spread = plumage()
    for (const side of [-1, 1]) {
      const s = side
      solid(body, spread, glider).scale.x = s
      const leg = skin('#2c2523')
      cord(
        body,
        leg,
        0.009,
        [s * 0.04, -0.057, 0.087],
        [s * 0.04, -0.083, 0.29],
        [s * 0.036, -0.1, 0.56],
        [s * 0.033, -0.116, 0.706],
      )
      oval(body, black, s * 0.036, -0.091, 0.414, 0.012, 0.014, 0.037)
      for (const d of [-1, 0, 1])
        cord(
          body,
          leg,
          0.004,
          [s * 0.033, -0.116, 0.696],
          [s * 0.032 + d * 0.012, -0.126, 0.751],
          [s * 0.033 + d * 0.021, -0.143, 0.776],
        )
      oval(neck, bone, s * 0.045, 0.106, -0.746, 0.009, 0.008, 0.009)
    }
    for (let j = -4; j <= 4; j++) {
      const t = j / 4
      const vane = oval(
        body,
        white,
        t * 0.045,
        -0.013,
        0.231,
        0.029,
        0.024,
        0.191 - Math.abs(t) * 0.033,
      )
      vane.rotation.set(0.17, t * 0.36, 0)
    }
  }
  pose(t: number, yaw: number, bank: number, climb: number, speed: number, still: boolean) {
    const k = still ? 0 : t
    const phase = k * 6.81
    const flight = still
      ? 0
      : Math.min(
          1,
          0.095 +
            Math.max(0.0, Math.sin(k * 1.51)) ** 1.5 * (0.6 + 0.36 * speed) +
            Math.max(0, climb) * 0.95,
        )
    const up = 0.091 + Math.sin(phase) * flight * 0.72
    const bend = -0.272 + 0.54 * flight * Math.sin(phase - 1.83)
    this.wings.value.set(up, bend, flight * Math.cos(phase))
    this.group.rotation.set(
      climb * 0.26 + Math.sin(k * 3) * 0.024,
      yaw,
      -bank * 0.59 + 0.036 * Math.sin(k * 0.78 + 2),
      'YXZ',
    )
    this.neck.rotation.set(
      -climb * 0.11 + 0.034 * Math.cos(k * 2),
      bank * 0.24 + 0.072 * Math.sin(k * 1.55),
      bank * 0.35,
    )
    this.group.position.y += 0.042 * Math.sin(k * 2.3) - 0.062 * flight * Math.sin(phase)
  }
}
