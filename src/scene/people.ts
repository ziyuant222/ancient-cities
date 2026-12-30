import * as T from 'three'

type Profile = [number, number, number, number?][]
// Local Y runs along the garment, Z points forward. The seams and loose folds are
// attached to the garment so they continue to follow the wearer while walking.
function drape(profile: Profile, steps: number, folds = 0, sculpt = false) {
  const p: number[] = [],
    indices: number[] = [],
    uv: number[] = []
  for (let j = 0; j < profile.length; j++) {
    const [y, rx, rz, back] = profile[j]
    const t = j / (profile.length - 1)
    for (let i = 0; i <= steps; i++) {
      const a = (i * Math.PI * 2) / steps
      const slip = Math.cos(a * 4) * 0.12 + Math.sin(t * 4.6) * 0.19
      const amount =
        folds *
        (0.9 - 0.6 * t) *
        (0.7 * Math.sin(a * 11 + slip) + 0.34 * Math.cos(a * 19 + slip * 2))
      const size = 1 + amount
      const x = Math.sin(a) * rx * size
      let z = (back ?? 0) + Math.cos(a) * rz * size
      if (sculpt && Math.cos(a) > 0.38) {
        const u = Math.abs(x)
        // Nose, cheek, orbital recess and mouth.
        z += 0.11 * Math.exp(-326 * x * x - 9 * (y + 0.051) ** 2)
        z += 0.031 * Math.exp(-92 * (u - 0.196) ** 2 - 74 * (y + 0.111) ** 2)
        z -= 0.049 * Math.exp(-124 * (u - 0.158) ** 2 - 218 * (y - 0.02) ** 2)
        z += 0.027 * Math.exp(-63 * x * x - 356 * (y + 0.24) ** 2)
      }
      p.push(x, y + (j === 0 ? amount * 0.068 : 0), z)
      uv.push(i / steps, t)
      const n = p.length / 3 - 1
      if (i * j) {
        const b = n - steps - 1
        indices.push(b - 1, b, n, b - 1, n, n - 1)
      }
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}
export function clothing() {
  return {
    face: drape(
      [
        [-0.5, 0.015, 0.033, 0.137],
        [-0.472, 0.159, 0.226, 0.114],
        [-0.404, 0.303, 0.347, 0.073],
        [-0.307, 0.38, 0.409, 0.04],
        [-0.238, 0.395, 0.452, 0.008],
        [-0.168, 0.427, 0.448, 0.012],
        [-0.105, 0.441, 0.477, 0.001],
        [-0.055, 0.442, 0.483],
        [0.009, 0.446, 0.481],
        [0.062, 0.448, 0.475],
        [0.13, 0.456, 0.478],
        [0.21, 0.45, 0.453],
        [0.31, 0.417, 0.395],
        [0.41, 0.309, 0.317],
        [0.47, 0.176, 0.174],
        [0.5, 0.001, 0.001],
      ],
      38,
      0,
      true,
    ),
    hem: drape(
      [
        [-0.5, 0.508, 0.472],
        [-0.48, 0.508, 0.471],
        [-0.42, 0.499, 0.468],
        [-0.3, 0.481, 0.445],
        [-0.12, 0.451, 0.407],
        [0.13, 0.426, 0.395],
        [0.32, 0.427, 0.406],
        [0.45, 0.383, 0.39],
        [0.5, 0.349, 0.391],
      ],
      40,
      0.106,
    ),
    tunic: drape(
      [
        [-0.5, 0.38, 0.423],
        [-0.424, 0.432, 0.476],
        [-0.24, 0.407, 0.393],
        [0.09, 0.479, 0.49],
        [0.23, 0.49, 0.492],
        [0.34, 0.508, 0.443],
        [0.386, 0.448, 0.412],
        [0.48, 0.222, 0.36],
        [0.5, 0.133, 0.28],
      ],
      32,
      0.078,
    ),
    sleeve: drape(
      [
        [-0.5, 0.49, 0.43],
        [-0.47, 0.489, 0.435],
        [-0.228, 0.444, 0.441],
        [-0.04, 0.408, 0.483],
        [0.171, 0.374, 0.423],
        [0.355, 0.367, 0.431],
        [0.465, 0.291, 0.327],
        [0.512, 0.023, 0.036],
      ],
      22,
      0.13,
    ),
    cap: drape(
      [
        [-0.5, 0.51, 0.42],
        [-0.28, 0.48, 0.5],
        [0.14, 0.49, 0.448],
        [0.43, 0.317, 0.314],
        [0.5, 0.092, 0.094],
      ],
      18,
      0.02,
    ),
    sphere: new T.SphereGeometry(0.5, 14, 9),
    oval: new T.SphereGeometry(0.5, 8, 6),
    spear: new T.ConeGeometry(0.5, 1, 6),
  }
}
export function silk() {
  const mat = new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: 0.84 })
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec2 stitch;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
   stitch=uv;`,
      )
    shader.fragmentShader =
      'varying vec2 stitch;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
    #include <color_fragment>
    float edge=1.-smoothstep(.036,.083,stitch.y);
    float line=1.-smoothstep(.003,.019,abs(stitch.y-.071));
    float shade=.84+.16*sin(stitch.y*3.81)+.041*cos(stitch.x*269.);
    diffuseColor.rgb*=shade*(1.-.45*edge);
    diffuseColor.rgb+=vec3(.33,.187,.085)*line;
   `,
      )
  }
  return mat
}
