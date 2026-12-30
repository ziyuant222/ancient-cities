import * as T from 'three'
import { Reflector } from 'three/examples/jsm/objects/Reflector.js'
import type { Pen } from './pen'
import type { Point } from '../types'
import { randomSource } from './geometry'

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
  const cols = 920,
    rows = 56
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
      vert.push(x, j === 0 ? -4 : j === rows ? -36 : rise * d * t + noise(x * 0.4, z * 0.4) * 3, z)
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
  void main(){
    vec3 V=loc-cameraPosition;
    vec3 N=normalize(form);
    if(N.y<0.)N=-N;
    float light=.32+.68*max(.0,dot(N,sun));
    float tufts=smoothNoise(loc.xz*.44)+.65*smoothNoise(loc.xz*.097)+.55*smoothNoise(loc.xz*.025);
    vec3 land=mix(vec3(.016,.037,.022),vec3(.26,.276,.124),.33*tufts)*light*(1.-night*.86);
    float thick=length(V)*.00227*(1.+wet*.32);
    float lower=exp(-max(.0,loc.y)*.011);
    float t=1.-exp(-thick*thick*(.24+.62*smoothstep(.3,1.46,thick)));
    float extent=max(abs(loc.x),abs(loc.z));
    float nearEdge=1.-smoothstep(550.,710.,extent);
    land=mix(land,vec3(.093,.096,.031)*(.57+.43*tufts)*(1.-night*.86),nearEdge*.91);
    t=mix(1.-exp(-thick*(.65+.52*lower)),t,1.-smoothstep(346.,723.,length(V)));
    vec3 air=mix(vec3(.204,.287,.335)*(1.-night*.9),mist,.54+.42*lower);
    air=mix(air,mist,smoothstep(940.,2290.,length(V)));
    air=mix(air,mist*vec3(.49,.58,.71),1.-smoothstep(.51,1.74,thick));
    gl_FragColor=vec4(mix(land,air,t),1.);
    #include <colorspace_fragment>
  }`,
  })
  group.add(new T.Mesh(g, mat))
  return group
}
export function water(p: Pen, low: boolean) {
  const pos: number[] = [],
    idx: number[] = []
  const poly = (pts: Point[]) => {
    const shift = pos.length / 3
    for (const [x, z] of pts) pos.push(x, -z, 0)
    const tris = T.ShapeUtils.triangulateShape(
      pts.map(([x, z]) => new T.Vector2(x, -z)),
      [],
    )
    for (const tri of tris) idx.push(...tri.map((i) => shift + i))
  }
  for (const l of p.ground.plan.lakes) poly(l)
  for (const l of p.ground.ponds) poly(l)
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
    gl_FragColor=vec4(mix(c,mist,1.-exp(-pow(.00229*d,2.))),1.);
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
  surface.position.y = 0.15
  const mat = surface.material as T.ShaderMaterial
  mat.uniforms.sun = p.uniforms.sun
  mat.uniforms.mist = p.uniforms.mist
  mat.uniforms.seconds = p.uniforms.seconds
  mat.uniforms.night = p.uniforms.night
  const render = surface.onBeforeRender
  let last = -1
  surface.onBeforeRender = function (...args) {
    const camera = args[2],
      x = camera.position.x,
      z = camera.position.z
    const close =
      camera.position.y < 180 && (p.ground.wet(x, z, 260) || p.ground.plan.lakes.length > 0)
    const on = close
    mat.uniforms.reflects.value = on ? 1 : 0
    if (on && (last <= 0 || p.uniforms.seconds.value - last > (low ? 0.094 : 0.049))) {
      last = p.uniforms.seconds.value
      render.apply(surface, args)
    }
  }

  return surface
}
