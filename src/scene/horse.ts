import * as T from 'three'
import { loft, skin, solid, oval, cord } from './silhouette'
import { randomSource } from './geometry'

// First-person rig. The poll, ears, crest and tack share the neck transformation.
// Long locks are tapered strands with distinct roots and tips, rather than a texture plane.
export class Mount {
  group = new T.Group()
  private ears: T.Group[] = []
  private head = new T.Group()
  private hair = new T.Group()
  private neck = new T.Group()
  private reins: T.Mesh[] = []
  constructor() {
    const coat = skin('#80452a', 0.66)
    coat.onBeforeCompile = (s) => {
      s.vertexShader =
        'varying vec3 localP;\n' +
        s.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
    localP=position;`,
        )
      s.fragmentShader =
        'varying vec3 localP;\n' +
        s.fragmentShader.replace(
          '#include <color_fragment>',
          `
      #include <color_fragment>
      vec3 q=localP;
      float locks=sin((q.x+q.y*.24+sin(q.z*21.)*.0025)*2604.+q.z*387.);
      float grain=fract(sin(dot(floor(q*vec3(776.,813.,99.)),vec3(81.2,27.9,124.)))*3524.724);
      diffuseColor.rgb*=.88+.186*grain+.12*locks;
      diffuseColor.rgb*=mix(vec3(.43,.36,.32),vec3(1.35,1.23,1.16),smoothstep(.0,.17,abs(q.x)));
     `,
        )
    }
    const black = skin('#211814', 0.64),
      hide = skin('#412416', 0.44),
      brass = skin('#d49c49', 0.32, 0.62)
    const red = skin('#922e1f', 0.73),
      edge = skin('#b3723a', 0.56),
      tips = skin('#261a18')
    const root = this.group
    root.add(this.neck)
    this.neck.add(this.head, this.hair)
    solid(
      this.neck,
      loft(
        [
          [-0.37, 1.17, 0.415, 0.35],
          [0.046, 1.28, 0.37, 0.36],
          [0.29, 1.407, 0.31, 0.29],
          [0.52, 1.463, 0.246, 0.349],
          [0.69, 1.559, 0.208, 0.348],
          [0.83, 1.695, 0.153, 0.277],
          [0.94, 1.804, 0.115, 0.173],
          [1.081, 1.81, 0.078, 0.112],
        ],
        62,
        48,
      ),
      coat,
    )
    const head = this.head
    solid(
      head,
      loft([
        [0.76, 1.721, 0.022, 0.042],
        [0.85, 1.759, 0.126, 0.201],
        [0.982, 1.762, 0.161, 0.227],
        [1.082, 1.735, 0.138, 0.224],
        [1.24, 1.588, 0.096, 0.181],
        [1.391, 1.393, 0.082, 0.115],
        [1.455, 1.371, 0.045, 0.078],
        [1.478, 1.367, 0.002, 0.002],
      ]),
      coat,
    )
    oval(head, tips, 0, 1.394, -1.359, 0.119, 0.107, 0.143).rotation.x = 0.58
    const random = randomSource(284)
    for (const side of [-1, 1]) {
      const s = side
      const ear = new T.Group()
      this.ears.push(ear)
      ear.position.set(s * 0.092, 1.931, -0.95)
      head.add(ear)
      const g = new T.BufferGeometry(),
        p: number[] = [],
        indices: number[] = [],
        colors: number[] = []
      for (let i = 0; i <= 18; i++) {
        const t = i / 18,
          w = (0.035 + 0.034 * Math.sin(t * Math.PI)) * (1 - t ** 1.87) + 0.002
        const y = t * 0.235
        for (let j = 0; j <= 16; j++) {
          const a = (j / 16 - 0.5) * Math.PI * 1.96
          const x = w * Math.sin(a)
          const z = w * (0.61 * Math.cos(a) + 0.22 * Math.cos(a * 2)) - 0.025 * t - 0.054 * t ** 3
          const C = new T.Color('#58321f').lerp(new T.Color('#17141a'), t * 0.87 + Math.abs(x) * 2)
          if (Math.cos(a) < -0.4) C.multiplyScalar(0.37)
          p.push(x + s * (0.052 * t + 0.006 * Math.sin(6 * t)), y, z)
          colors.push(C.r, C.g, C.b)
          let k = p.length / 3 - 1
          if (j * i) indices.push(k - 18, k - 17, k, k - 18, k, k - 1)
        }
      }
      g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
      g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
      g.setIndex(indices)
      g.computeVertexNormals()
      solid(
        ear,
        g,
        new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.77 }),
      )
      cord(
        ear,
        tips,
        0.004,
        [s * 0.015, 0.0, 0],
        [s * 0.056, 0.087, -0.017],
        [s * 0.058, 0.145, -0.028],
        [s * 0.03, 0.231, -0.073],
      )
      oval(head, black, s * 0.138, 1.81, -1.083, 0.028, 0.023, 0.046)
      // Cheekpiece, browband, stitched rein, metal ring and small scarlet knot.
      cord(
        head,
        hide,
        0.016,
        [0.094 * s, 1.96, -0.842],
        [s * 0.166, 1.825, -0.936],
        [s * 0.144, 1.68, -1.126],
        [s * 0.104, 1.427, -1.331],
      )
      cord(
        head,
        brass,
        0.005,
        [0.09 * s, 1.972, -0.835],
        [s * 0.175, 1.83, -0.929],
        [s * 0.154, 1.687, -1.122],
        [s * 0.112, 1.43, -1.33],
      )
      const circle = solid(head, new T.TorusGeometry(0.038, 0.007, 8, 30), brass, [
        s * 0.167,
        1.817,
        -0.934,
      ])
      circle.rotation.y = 1.42
      oval(head, brass, 0.16 * s, 1.902, -0.867, 0.023, 0.029, 0.017)
      const strap: [number, number, number][] = [
        [s * 0.112, 1.445, -1.346],
        [s * 0.206, 1.811, -1.044],
        [s * 0.287, 1.818, -0.815],
        [s * 0.338, 1.829, -0.61],
        [s * 0.421, 1.968, -0.311],
        [s * 0.446, 1.883, -0.131],
        [s * 0.426, 1.707, 0.22],
        [s * 0.501, 1.682, 0.57],
      ]
      this.reins.push(cord(this.neck, hide, 0.015, ...strap))
      this.reins.push(
        cord(
          this.neck,
          edge,
          0.0032,
          ...strap.map(([x, y, z]) => [x + s * 0.009, y + 0.012, z] as [number, number, number]),
        ),
      )
      for (let k = 0; k < 6; k++)
        oval(
          head,
          brass,
          s * (0.163 - (0.012 * k) / 5),
          1.872 - (0.163 * k) / 5,
          -0.904 - k * 0.043,
          0.008,
          0.009,
          0.011,
        )
      for (let i = 0; i < 12; i++) {
        const x = s * (0.177 + random() * 0.016)
        cord(
          head,
          red,
          0.003,
          [s * 0.17, 1.85, -0.889],
          [x, 1.778, -0.854],
          [x + 0.03 * s * random(), 1.7 + random() * 0.035, -0.816 + random() * 0.023],
        )
      }
    }
    cord(
      head,
      hide,
      0.021,
      [-0.155, 1.814, -0.875],
      [-0.144, 1.918, -0.862],
      [0, 1.997, -0.829],
      [0.144, 1.918, -0.862],
      [0.155, 1.814, -0.875],
    )
    cord(
      head,
      edge,
      0.005,
      [-0.159, 1.814, -0.867],
      [-0.149, 1.918, -0.853],
      [0, 2.008, -0.819],
      [0.149, 1.918, -0.853],
      [0.159, 1.814, -0.867],
    )
    for (const s of [-1, 1]) {
      cord(
        this.neck,
        hide,
        0.022,
        [s * 0.042, 1.985, -0.792],
        [s * 0.125, 1.948, -0.777],
        [s * 0.177, 1.878, -0.763],
        [s * 0.193, 1.77, -0.718],
        [s * 0.23, 1.58, -0.587],
      )
      for (let i = 0; i < 4; i++) {
        const u = i / 4
        oval(
          this.neck,
          brass,
          s * (0.099 + 0.128 * u),
          1.965 - 0.164 * u,
          -0.75 + 0.034 * u,
          0.013,
          0.014,
          0.009,
        )
      }
    }
    solid(
      this.hair,
      loft([
        [-0.35, 1.48, 0.172, 0.095],
        [0.03, 1.615, 0.128, 0.07],
        [0.35, 1.708, 0.066, 0.063],
        [0.62, 1.847, 0.053, 0.056],
        [0.82, 1.965, 0.037, 0.05],
        [0.968, 1.975, 0.036, 0.045],
        [1.1, 1.923, 0.021, 0.01],
      ]),
      black,
    )
    const P: number[] = [],
      C: number[] = [],
      I: number[] = []
    for (let i = 0; i < 1950; i++) {
      const v = random()
      const root = 0.04 + 0.952 * v
      const s = random() < 0.86 ? 1 : -1,
        length = (0.069 + 0.222 * random()) * (1 - v * 0.47)
      const thick = 0.00087 + 0.0024 * random()
      const side = (random() - 0.43) * 0.039 * s
      const y = 1.617 + 0.353 * (root * root * (3 - 2 * root)) + random() * 0.028
      const tone = new T.Color(random() < 0.93 ? '#211a18' : '#734026').multiplyScalar(
        0.25 + random() * 1.41,
      )
      const wave = random() * 6.28,
        kink = random() * 0.063 + 0.039
      for (let j = 0; j <= 10; j++) {
        const t = j / 10
        const angle = Math.sin(t * 11 + wave)
        const x = side + s * t * (kink + 0.0045 * angle) * (0.77 + 0.43 * Math.sin(t * Math.PI))
        const Y =
          y + Math.sin(t * Math.PI) * (0.026 + length * 0.13) - t * t * (length * 0.46 + 0.021)
        const z = -root + t * length + angle * 0.002 * t
        const k = P.length / 3
        const w = thick * (1 - t * 0.96)
        P.push(x - w, Y, z, x + w, Y + w * 0.39, z)
        const f = 0.61 + Math.sin(t * 2.65) * 0.48
        C.push(
          tone.r * f,
          tone.g * f,
          tone.b * f,
          tone.r * f * 0.6,
          tone.g * f * 0.6,
          tone.b * f * 0.6,
        )
        if (j) I.push(k - 2, k, k + 1, k - 2, k + 1, k - 1)
      }
    }
    const mane = new T.BufferGeometry()
    mane.setAttribute('position', new T.Float32BufferAttribute(P, 3))
    mane.setAttribute('color', new T.Float32BufferAttribute(C, 3))
    mane.setIndex(I)
    mane.computeVertexNormals()
    solid(
      this.hair,
      mane,
      new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.48, side: T.DoubleSide }),
    )
  }
  pose(t: number, step: number, motion: number, yaw: number, bank: number, slope: number) {
    const nod = Math.sin(step * 2) * motion
    this.group.rotation.set(slope * 0.32, yaw, 0, 'YXZ')
    this.neck.rotation.set(
      0.027 * nod + 0.01 * Math.cos(t * 1.29),
      0.035 * bank + 0.017 * motion * Math.sin(step) + 0.008 * Math.sin(t * 1.17),
      -0.016 * Math.sin(step) * motion,
    )
    this.neck.position.y = 0.021 * nod
    this.head.rotation.y = 0.02 * Math.sin(t * 0.93) + bank * 0.048
    this.hair.rotation.z = motion * 0.031 * Math.sin(step + 0.61)
    this.ears.forEach((ear, i) => {
      const twitch = Math.pow(0.5 + 0.5 * Math.sin(i * 2.81 + t * 2.27), 18)
      ear.rotation.set(
        -0.17 - 0.15 * motion + 0.084 * nod - 0.33 * twitch,
        (i ? 1 : -1) * (0.18 + twitch * 0.66),
        (i ? 1 : -1) * (-0.059 - 0.152 * twitch),
      )
    })
    for (const r of this.reins) r.position.y = 0.04 * motion * Math.sin(step * 2 - 0.72)
  }
}
