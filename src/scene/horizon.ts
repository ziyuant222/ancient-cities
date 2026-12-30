import * as T from 'three'
import { Reflector } from 'three/examples/jsm/objects/Reflector.js'
import type { Pen, Uniforms } from './pen'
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
export function sky(uniforms: Uniforms) {
  const mat = new T.ShaderMaterial({
    uniforms: { uNight: uniforms.night, seconds: uniforms.seconds },
    depthWrite: false,
    side: T.BackSide,
    vertexShader: `varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);}`,
    fragmentShader: `varying vec3 dir;uniform float uNight,seconds;
  ${grain}
  void main(){
   vec3 d=normalize(dir);
   float t=smoothstep(-.012,.54,d.y);
   vec2 q=d.xz/max(.04,d.y)*.8+vec2(.004*seconds,0.);
   float clouds=smoothstep(.44,.75,smoothNoise(q)*.6+.26*smoothNoise(q*2.6)+.14*smoothNoise(q*6.4));
   vec3 c=mix(vec3(1.,.846,.672),vec3(.178,.48,.69),pow(t,.255));
   c=mix(c,vec3(1.,.966,.85),clouds*.73*smoothstep(.025,.225,d.y));
   float stars=pow(hash(floor(d.xz*670.)),190.)*smoothstep(.04,.49,d.y);
   c=mix(c,mix(vec3(.095,.147,.228),vec3(.006,.014,.051),pow(t,.39))+stars*.8,uNight);
   float s=max(0.,dot(normalize(vec3(-.67,.22,-.94)),d));
   c+=vec3(.8,.52,.25)*pow(s,22.)*(1.-uNight)+vec3(1.,.93,.7)*smoothstep(.99912,.9993,s);
   gl_FragColor=vec4(c+(hash(gl_FragCoord.xy)-.5)*.009,1.);
   #include <colorspace_fragment>
  }`,
  })
  const mesh = new T.Mesh(new T.SphereGeometry(3100, 32, 24), mat)
  mesh.frustumCulled = false
  mesh.renderOrder = -200
  return mesh
}
export function hills(p: Pen) {
  const group = new T.Group(),
    rng = randomSource(p.city.seed)
  const lake = p.city.theme === 'lake'
  for (let ring = 0; ring < 4; ring++) {
    const n = 344,
      slices = 7,
      geometry = new T.BufferGeometry(),
      positions: number[] = [],
      indices: number[] = [],
      colors: number[] = []
    const base = new T.Color(['#809765', '#5d8065', '#658681', '#55748b'][ring])
    const seed = rng() * 9
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2,
        R = 606 + ring * 188 + Math.cos(5 * a + seed) * 41 + Math.cos(11 * a + seed) * 16
      const height =
        (0.42 +
          0.18 * Math.sin(a * 7 + seed) +
          0.13 * Math.cos(a * 13 + seed) +
          0.086 * Math.cos(a * 21 + seed) +
          0.061 * Math.cos(a * 37 + seed) +
          0.045 * Math.sin(a * 73 + seed) +
          0.097 * rng()) *
        (lake ? 128 : p.city.theme === 'song' ? 33 : 91) *
        (ring * 0.49 + 0.78)
      for (let j = 0; j < slices; j++) {
        const t = j / (slices - 1),
          r = R + t * 233 + (rng() - 0.5) * 15
        const u = base.clone().multiplyScalar(0.75 + 0.19 * rng() + j * 0.04)
        colors.push(u.r, u.g, u.b)
        positions.push(r * Math.sin(a), height * Math.pow(t, 1.6) - 4 + rng() * 7, r * Math.cos(a))
        const k = positions.length / 3 - 1
        if (j && i) indices.push(k, k - 1, k - slices - 1, k, k - slices - 1, k - slices)
      }
    }
    geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
    geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    geometry.setIndex(indices)
    geometry.computeVertexNormals()
    const m = new T.ShaderMaterial({
      side: T.DoubleSide,
      vertexColors: true,
      uniforms: { night: p.uniforms.night, layer: { value: ring } },
      vertexShader: `varying vec3 col;varying vec3 loc;void main(){col=color;loc=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 col;varying vec3 loc;uniform float night,layer;
    void main(){
      vec3 horizon=mix(vec3(.905,.843,.712),vec3(.042,.072,.134),night);
      vec3 peak=mix(vec3(.05,.17,.22)+col*.39,vec3(.019,.046,.077),night);
      float amount=.88-min(1.,max(0.,loc.y/(50.+layer*38.)))*.51+layer*.08;
      gl_FragColor=vec4(mix(peak,horizon,min(.96,amount)),1.);
      #include <colorspace_fragment>
    }`,
    })
    group.add(new T.Mesh(geometry, m))
  }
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
    },
    vertexShader: `uniform mat4 textureMatrix;varying vec4 reflection; varying vec3 here;
   void main(){reflection=textureMatrix*vec4(position,1.);here=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `uniform vec3 color;uniform sampler2D tDiffuse; uniform float seconds,night,reflects; varying vec4 reflection; varying vec3 here;
   ${grain}
   void main(){
    vec2 p=here.xz;vec3 v=cameraPosition-here;
    float r=smoothNoise(p*vec2(.58,2.)+vec2(seconds*.25,-seconds*.3));
    float s=smoothNoise(p*vec2(.29,1.3)+vec2(seconds*-.41,seconds*.41));
    vec2 uv=reflection.xy/reflection.w+(vec2(r,s)-.5)*.021;
    vec3 sky=mix(vec3(.68,.78,.77),vec3(.02,.047,.12),night);
    vec3 refl=reflects>.5?texture2D(tDiffuse,uv).rgb:sky;
    float f=pow(1.-abs(normalize(v).y),2.);
    vec3 c=mix(color*(1.-night*.84)*(.79+.18*r+.18*s),refl,.32+.24*f);
    c+=vec3(.32,.30,.24)*smoothstep(1.55,1.92,r+s)*(.86-.71*night);
    gl_FragColor=vec4(mix(c,sky,smoothstep(275.,1250.,length(v))),1.);
    #include <colorspace_fragment>
   }`,
  }
  const surface = new Reflector(geo, {
    multisample: 0,
    textureWidth: low ? 256 : 640,
    textureHeight: low ? 192 : 448,
    color: p.palette.water,
    shader,
  })
  surface.rotation.x = -Math.PI / 2
  surface.position.y = 0.15
  const mat = surface.material as T.ShaderMaterial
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
    const on = !low && close
    mat.uniforms.reflects.value = on ? 1 : 0
    if (on && (last <= 0 || p.uniforms.seconds.value - last > 0.072)) {
      last = p.uniforms.seconds.value
      render.apply(surface, args)
    }
  }

  return surface
}
