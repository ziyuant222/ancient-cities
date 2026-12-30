import * as T from 'three'
import { Reflector } from 'three/examples/jsm/objects/Reflector.js'
import type { Pen } from './pen'
import type { Point } from '../types'
import { randomSource } from './geometry'
import { countryside } from './tang/plains'

const grain = `
float hash(vec2 p){
 vec3 p3=fract(vec3(p.xyx)*.1031);
 p3+=dot(p3,p3.yzx+33.33);
 return fract((p3.x+p3.y)*p3.z);
}
float smoothNoise(vec2 p){
 vec2 u=fract(p),q=floor(p);u=u*u*(3.-2.*u);
 return mix(mix(hash(q),hash(q+vec2(1,0)),u.x),mix(hash(q+vec2(0,1)),hash(q+vec2(1,1)),u.x),u.y);
}
`
/** Irregular, terraced distance bands. Synthetic terrain only, never used as elevation evidence. */
export function hills(p: Pen) {
  const group = new T.Group(),
    rng = randomSource(p.city.seed)
  const scale = { tang: 0.31, song: 0.063, lake: 0.58, capital: 0.215 }[p.city.theme]
  const phase = rng() * 67
  const noise = (x: number, z: number) => {
    const at = (a: number, b: number) => {
      const k = Math.sin(a * 735.1 + b * 27.91 + phase) * 7219.3641
      return k - Math.floor(k)
    }
    const i = Math.floor(x),
      j = Math.floor(z),
      u = x - i,
      v = z - j
    const f = u * u * (3 - 2 * u),
      g = v * v * (3 - 2 * v)
    return (
      (at(i, j) * (1 - f) + at(i + 1, j) * f) * (1 - g) +
      (at(i, j + 1) * (1 - f) + at(i + 1, j + 1) * f) * g
    )
  }
  const vert: number[] = [],
    idx: number[] = []
  const cols = p.city.extent ? 1216 : 920,
    rows = p.city.extent ? 85 : 56
  for (let i = 0; i <= cols; i++) {
    const a = ((i % cols) / cols) * Math.PI * 2
    for (let j = 0; j <= rows; j++) {
      const s = j / rows
      const landEdge =
        514 +
        noise(6 * Math.sin(a), 6 * Math.cos(a)) * 28 +
        noise(34 * Math.sin(a), 34 * Math.cos(a)) * 17
      const r = landEdge / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))) + s ** 1.71 * 1890
      const x = Math.sin(a) * r,
        z = Math.cos(a) * r
      const n =
        noise(x * 0.0048, z * 0.0048) * 0.52 +
        noise(x * 0.012, z * 0.012) * 0.24 +
        noise(x * 0.029, z * 0.029) * 0.14 +
        noise(x * 0.068, z * 0.068) * 0.066 +
        noise(x * 0.17, z * 0.17) * 0.043
      const t = 1 - Math.exp(-s * 5.6)
      const rise = scale * (276 * s + 36) * (n * 1.06 + 0.002)
      const d = Math.max(0, Math.sin(31 * s + Math.sin(a * 5) * 1.5)) * 0.42 + 0.66
      if (p.city.extent) {
        // The Qinling skyline belongs south of the city. Keep the northern
        // Wei plain much lower and allow for the real distances in the fog.
        const radial = Math.max(Math.abs(Math.sin(a)), Math.abs(Math.cos(a)))
        const r0 = 6000 / radial
        const v = Math.max(0, (j - 1) / (rows - 1))
        const radius = j === 0 ? r0 - 125 : r0 + (43800 - r0) * v ** 1.771
        const X = Math.sin(a) * radius,
          Z = Math.cos(a) * radius
        const k = T.MathUtils.smoothstep(radius, r0, r0 + 1867)
        const apron = p.ground.elevation(X, Z) - 0.058
        // East-west ranges are offset from the city, rather than concentric
        // with the viewer. A few lower, broken ridges stand in front of the
        // main divide and the northern Wei floodplain stays open.
        const ridges = (cx: number, cy: number) => 1 - Math.abs(noise(cx, cy) * 2 - 1)
        const warp = 4917 * (noise(X * 0.000063, Z * 0.000051) - 0.5)
        const into = Z + 0.121 * X + warp
        const spine = (at: number, sigma: number) => Math.exp(-(((into - at) / sigma) ** 2))
        const rock =
          0.44 * noise(X * 0.000137, Z * 0.000181) +
          0.33 * ridges(X * 0.000399, Z * 0.000343) +
          0.161 * noise(X * 0.000894, Z * 0.00073) +
          0.069 * ridges(X * 0.00244, Z * 0.00098)
        const undulation =
          T.MathUtils.smoothstep(radius, 11000, 20930) *
          n *
          (213 + 420 * Math.abs(Math.sin(a)) ** 5)
        const foothills =
          undulation +
          T.MathUtils.smoothstep(into, 13700, 21000) *
            ((201 + 1520 * rock) * spine(22000, 3280) +
              (356 + 1790 * rock) * spine(27860, 3730) +
              (1007 + 1421 * rock) * spine(36340, 4730) +
              198 * spine(41209, 6130))
        const h = j === 0 ? apron - 28 : apron * (1 - k) + k * (16 + n * 33) + foothills
        vert.push(X, h, Z)
      } else
        vert.push(
          x,
          j === 0 ? -4 : j === rows ? -36 : rise * d * t + noise(x * 0.4, z * 0.4) * 3,
          z,
        )
      const k = vert.length / 3 - 1
      if (i * j) idx.push(k - rows - 2, k - 1, k, k - rows - 2, k, k - rows - 1)
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(vert, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  const mat = new T.ShaderMaterial({
    uniforms: {
      sun: p.uniforms.sun,
      mist: p.uniforms.mist,
      night: p.uniforms.night,
      wet: p.uniforms.wet,
    },
    side: T.DoubleSide,
    vertexShader: `varying vec3 loc,form;void main(){loc=position;form=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec3 loc,form;uniform vec3 mist,sun;uniform float wet,night;
  ${grain}
  ${p.city.extent ? countryside : ''}
  void main(){
    vec3 V=loc-cameraPosition;
    ${p.city.extent ? 'V*=.054;' : ''}
    vec3 N=normalize(form);
    if(N.y<0.)N=-N;
    float light=.32+.68*max(.0,dot(N,sun));
    float tufts=smoothNoise(loc.xz*.44)+.65*smoothNoise(loc.xz*.097)+.55*smoothNoise(loc.xz*.025);
    vec3 land=mix(vec3(.016,.037,.022),vec3(.26,.276,.124),.33*tufts)*light*(1.-night*.86);
    float thick=length(V)*.00227*(1.+wet*.32);
    float lower=exp(-max(.0,loc.y)*${p.city.extent ? '.00089' : '.011'});
    float t=1.-exp(-thick*thick*(.24+.62*smoothstep(.3,1.46,thick)));
    float extent=max(abs(loc.x),abs(loc.z));
    float nearEdge=1.-smoothstep(550.,710.,extent);
    land=mix(land,vec3(.093,.096,.031)*(.57+.43*tufts)*(1.-night*.86),nearEdge*.91);
    t=mix(1.-exp(-thick*(.65+.52*lower)),t,1.-smoothstep(346.,723.,length(V)));
    vec3 air=mix(vec3(.204,.287,.335)*(1.-night*.9),mist,.54+.42*lower);
    air=mix(air,mist,smoothstep(940.,2290.,length(V)));
    air=mix(air,mist*vec3(.49,.58,.71),1.-smoothstep(.51,1.74,thick));
    ${
      p.city.extent
        ? `
      float altitude=smoothstep(72.,1580.,cameraPosition.y);
      float veil=smoothstep(28.,997.,loc.y);
      float farPeak=smoothstep(1052.,2010.,length(V));
      float hillCountry=smoothstep(8300.,14500.,loc.z);
      float heightVeil=mix(.04,.214,hillCountry)+.796*smoothstep(30.,1555.,loc.y);
      float ridgeLight=clamp(.675*max(.0,dot(N,sun))+.32*tufts,0.,1.);
      // Aerosols near the plain warm the bases of the hills. Ranges
      // become bluer and less contrasty with distance above that layer.
      vec3 slate=mix(vec3(.084,.123,.162),vec3(.226,.257,.271),ridgeLight);
      vec3 vapour=mix(mist,vec3(.446,.49,.517),heightVeil*.806);
      float openness=(.085+.53*veil+.094*altitude)*(1.-.61*farPeak);
      openness+=.097*hillCountry*max(.0,1.-farPeak)*ridgeLight;
      openness*=smoothstep(3.,287.,length(V));
      float bank=daleNoise(loc.xz*.00033);
      openness*=.94+.17*bank;
      vec3 sky=mix(vapour,slate,min(.92,openness))*(1.-.893*night);
      air=mix(mist,sky,clamp(.142*altitude+heightVeil,.0,1.));
      t=1.;
    `
        : ''
    }
    vec3 panorama=mix(land,air,t);
    ${
      p.city.extent
        ? `
      float massif=smoothstep(8830.,22341.,length(loc.xz));
      float overhead=smoothstep(1468.,7840.,cameraPosition.y);
      vec3 plain=valley(loc,mist,night);
      vec3 shoulder=mix(plain,panorama,clamp(massif+.412*veil*massif,0.,1.)*(1.-.66*overhead));
      panorama=mix(shoulder,panorama,(1.-smoothstep(32.,1080.,cameraPosition.y))*
          (1.-hillCountry*(1.-smoothstep(390.,971.,loc.y))));
    `
        : ''
    }
    gl_FragColor=vec4(panorama,1.);
    #include <colorspace_fragment>
  }`,
  })
  group.add(new T.Mesh(g, mat))
  return group
}
type Basin = { height: number; polygons: Point[][] }
let reflecting = false
export function water(p: Pen, low: boolean, basin?: Basin) {
  const pos: number[] = [],
    idx: number[] = []
  const poly = (pts: Point[]) => {
    const shift = pos.length / 3
    for (const [x, z] of pts) pos.push(x, -z, basin ? p.ground.elevation(x, z) - basin.height : 0)
    const tris = T.ShapeUtils.triangulateShape(
      pts.map(([x, z]) => new T.Vector2(x, -z)),
      [],
    )
    for (const tri of tris) idx.push(...tri.map((i) => shift + i))
  }
  for (const l of basin?.polygons ?? [...p.ground.plan.lakes, ...p.ground.ponds]) poly(l)
  if (!basin)
    for (const { a, b, dx, dz, length, w } of p.ground.streams) {
      const u = (w * 0.5 * dz) / length,
        v = (w * 0.5 * dx) / length
      poly([
        [a[0] - u, a[1] + v],
        [a[0] + u, a[1] - v],
        [b[0] + u, b[1] - v],
        [b[0] - u, b[1] + v],
      ])
      for (const q of [a, b])
        poly(
          Array.from({ length: 18 }, (_, i) => [
            q[0] + w * 0.5 * Math.cos((i * Math.PI) / 9),
            q[1] + w * 0.5 * Math.sin((i * Math.PI) / 9),
          ]),
        )
    }
  if (!idx.length) return
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setIndex(idx)
  const shader = {
    uniforms: {
      color: { value: null },
      tDiffuse: { value: null },
      textureMatrix: { value: null },
      night: { value: 0 },
      seconds: { value: 0 },
      reflects: { value: 0 },
      sun: { value: null },
      mist: { value: null },
    },
    vertexShader: `uniform mat4 textureMatrix;varying vec4 reflection; varying vec3 here;
   void main(){reflection=textureMatrix*vec4(position,1.);here=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `uniform vec3 color,sun,mist;uniform sampler2D tDiffuse; uniform float seconds,night,reflects; varying vec4 reflection; varying vec3 here;
   ${grain}
   void main(){
    vec2 p=here.xz;vec3 view=cameraPosition-here;
    vec3 v=normalize(view);
    float time=seconds*.68;
    float d=length(view);
    float r=smoothNoise(p*vec2(.91,2.47)+vec2(time*.3,-time*.52));
    float s=smoothNoise(p*vec2(.45,1.76)+vec2(time*-.37,time*.49));
    vec2 wind=vec2(r,s)-.5;
    wind+=.36*(vec2(smoothNoise(p*vec2(3.,8.8)+time),smoothNoise(p*vec2(2.1,11.5)-time))-.5)*(1.-smoothstep(42.,154.,d));
    vec3 N=normalize(vec3(wind.x*.16,1.,wind.y*.19));
    vec2 uv=reflection.xy/max(.0001,reflection.w)+wind*mix(.036,.012,smoothstep(4.,151.,d));
    vec3 refl=reflects>.5?texture2D(tDiffuse,clamp(uv,vec2(.001),vec2(.999))).rgb:mist*.62;
    float f=pow(1.-clamp(dot(v,N),.0,1.),3.55);
    vec3 bottom=(color*.61+vec3(.057,.048,.02))*(1.-night*.87)*(.221+.044*r+.048*s);
    vec3 c=mix(bottom,refl*vec3(.82,.95,.935),.137+.74*f);
    float glint=pow(max(.0,dot(reflect(-sun,N),v)),490.);
    c+=vec3(1.,.76,.45)*glint*(2.6-2.12*night);
    ${
      basin
        ? `
     float grazing=smoothstep(.07,.42,f);
     c+=vec3(.021,.029,.013)*(1.-night*.91)*(1.-grazing)*(.74+.53*s);
     float altitude=max(0.,cameraPosition.y-here.y);
     float farLight=1.-exp(-pow(d/(1140.+3.144*altitude),2.));
     c=mix(c,vec3(.043,.117,.104)*(.8+.43*s)*(1.-.86*night),smoothstep(345.,1842.,altitude));
     gl_FragColor=vec4(mix(c,mist,farLight),1.);
    `
        : 'gl_FragColor=vec4(mix(c,mist,1.-exp(-pow(.00229*d,2.))),1.);'
    }
    #include <colorspace_fragment>
   }`,
  }
  const surface = new Reflector(geo, {
    multisample: 0,
    textureWidth: low ? 384 : 896,
    textureHeight: low ? 288 : 560,
    color: p.palette.water,
    shader,
  })
  surface.rotation.x = -Math.PI / 2
  surface.position.y = 0.15 + (basin?.height ?? 0)
  geo.computeBoundingBox()
  const box = geo.boundingBox!
  const bounds = new T.Box3(
    new T.Vector3(box.min.x, surface.position.y, -box.max.y),
    new T.Vector3(box.max.x, surface.position.y, -box.min.y),
  )
  const mat = surface.material as T.ShaderMaterial
  mat.uniforms.sun = p.uniforms.sun
  mat.uniforms.mist = p.uniforms.mist
  mat.uniforms.seconds = p.uniforms.seconds
  mat.uniforms.night = p.uniforms.night
  const render = surface.onBeforeRender
  // Seek, cuts, and portal jumps invalidate the previous projected reflection
  // even inside the normal update interval. Track rotation for reverse angles.
  let last = -1
  const eye = new T.Vector3(),
    rotation = new T.Quaternion()
  surface.onBeforeRender = function (...args) {
    const camera = args[2],
      x = camera.position.x,
      z = camera.position.z
    // A second basin must not recursively render the first basin.
    if (reflecting) return
    const close = basin
      ? bounds.distanceToPoint(camera.position) < (low ? 238 : 376) &&
        camera.position.y - surface.position.y < 161
      : camera.position.y < 180 && (p.ground.wet(x, z, 260) || p.ground.plan.lakes.length > 0)
    const on = close
    mat.uniforms.reflects.value = on ? 1 : 0
    const now = p.uniforms.seconds.value
    if (!on) last = -1
    else if (
      last <= 0 ||
      now < last ||
      now - last > (low ? 0.094 : 0.049) ||
      eye.distanceToSquared(camera.position) > 1.44 ||
      Math.abs(rotation.dot(camera.quaternion)) < 0.9994
    ) {
      eye.copy(camera.position)
      rotation.copy(camera.quaternion)
      last = p.uniforms.seconds.value
      reflecting = true
      try {
        render.apply(surface, args)
      } finally {
        reflecting = false
      }
    }
  }

  return surface
}
