import * as T from 'three'
import { randomSource } from '../geometry'
import { kitchens } from './bazaar'
import type { Pen } from '../pen'

// Wisps leave a fixed vessel, expand and shear with the air. The finest
// particles are wrapped in a moving near field, but stay anchored in world
// space as the camera passes through them.
const vertexShader = `
 attribute vec4 plume;
 uniform float t;
 uniform vec3 sun;
 varying float opacity,light,grain,style,clock;
 varying vec2 plane;
 void main(){
   float seed=plume.w;
   vec3 origin=plume.xyz;
   float r=fract(seed*.617);
   float age=fract(t*(.34+.154*r)+seed);
   float k=sin(seed*59.);
   vec3 p;
   float width;
   style=step(1000.,seed);
   if(style<.5){
     width=.104+(.39+.246*fract(seed*17.))*age;
     p=origin+vec3(.052*k+.047*sin(age*9.+seed)+age*age*.421,
       age*1.33,.036*cos(seed*51.)+age*.16*sin(seed*6.28+age*3.15));
     opacity=(1.-smoothstep(.09,1.,age))*smoothstep(.0,.132,age)*.082;
   }else{
     // Drift in the eddies of the street. Fade each grain at the boundary.
     vec3 span=vec3(24.,9.,24.);
     vec3 eddy=vec3(.159*t+.246*sin(t*.93+k*3.),.083*t+.067*cos(t+seed),.052*t+.107*cos(t*.472+seed));
     vec3 delta=mod(origin+eddy-cameraPosition+span*.5,span)-span*.5;
     p=delta+cameraPosition;
     float nearEdge=max(max(abs(delta.x)/12.,abs(delta.z)/12.),abs(delta.y)/4.5);
     opacity=.39*(1.-smoothstep(.66,1.,nearEdge))*smoothstep(.32,.95,length(delta))*(1.-smoothstep(4.6,13.,length(delta)));
     width=.0026+.01*fract(seed*.14);
   }
   light=pow(max(.0,dot(sun,normalize(p-cameraPosition))),3.);
   grain=seed;
   clock=t;
   plane=position.xy;
   vec4 view=modelViewMatrix*vec4(p,1.);
   view.xy+=plane*width;
   gl_Position=projectionMatrix*view;
 }`
const vaporNoise = `
 float rand(vec2 p){
   vec3 q=fract(p.xyx*.1083);
   q+=dot(q,q.zxy+31.38);return fract((q.x+q.z)*q.y);
 }
 float noise(vec2 p){
   vec2 m=floor(p),f=fract(p);
   f=f*f*(3.-2.*f);
   return mix(mix(rand(m),rand(m+vec2(1,0)),f.x),mix(rand(m+vec2(0,1)),rand(m+1.),f.x),f.y);
 }
`
const fragmentShader = `
 varying float opacity,light,grain,style,clock;
 varying vec2 plane;
 uniform float night;
 ${vaporNoise}
 void main(){
   float a=1.-smoothstep(.0,1.,length(plane));
   vec3 color=vec3(.88,.816,.71)*(1.-.76*night);
   if(style<.5){
     vec2 v=plane*vec2(4.,2.8)+vec2(grain*.212,-clock*.84);
     float twist=noise(v);
     float swirl=noise(v*.846+twist+3.3)+.531*noise(v*2.683+twist+1.);
     a*=.174+smoothstep(.39,1.14,swirl);
     color*=.68+light*1.42;
   }else{
     color=vec3(1.,.726,.34)*(.718+2.1*light);
     a*=1.-night*.972;
   }
   gl_FragColor=vec4(color,opacity*a);
 }`
export function air(p: Pen) {
  const tea = kitchens.get(p)
  if (!tea?.length || !p.textures) return
  const rng = randomSource(196)
  const q = new T.InstancedBufferGeometry()
  q.setAttribute(
    'position',
    new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3),
  )
  q.setIndex([0, 1, 2, 2, 1, 3])
  const sources: number[] = []
  const low = typeof innerWidth !== 'undefined' && innerWidth < 740
  for (let i = 0; i < (low ? 283 : 813); i++)
    sources.push(rng() * 24, rng() * 9, rng() * 24, 1001 + rng() * 637)
  for (const o of tea) for (let i = 0; i < 14; i++) sources.push(o.x, o.y, o.z, rng() * 90)
  q.setAttribute('plume', new T.InstancedBufferAttribute(new Float32Array(sources), 4))
  q.instanceCount = sources.length / 4
  const m = new T.ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: { sun: p.uniforms.sun, night: p.uniforms.night, t: p.uniforms.seconds },
    transparent: true,
    depthWrite: false,
  })
  const mesh = new T.Mesh(q, m)
  mesh.frustumCulled = false
  mesh.name = '煎茶与浮尘'
  mesh.renderOrder = 5
  p.infillGroup.add(mesh)
  p.extensions.push({
    update(camera) {
      const { x, y, z } = camera.position
      mesh.visible =
        y - p.ground.elevation(x, z) < 15 &&
        Math.abs(Math.abs(x) - 3110) < 472 &&
        Math.abs(z - 1014) < 536
    },
    dispose() {
      m.dispose()
      q.dispose()
    },
  })
}
// Local dust lifted at an actual hoof impact. Particle age is derived from
// the gait, so seeking a shot, pausing or stepping the film at 24 Hz works
// without a separate emitter simulation or a history buffer.
export class HoofDust {
  private geometry = new T.InstancedBufferGeometry()
  private locations = new T.InstancedBufferAttribute(new Float32Array(4 * 256), 4)
  private material: T.ShaderMaterial
  private mesh: T.Mesh
  constructor(p: Pen, root: T.Group) {
    const g = this.geometry
    g.setAttribute(
      'position',
      new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3),
    )
    g.setIndex([0, 1, 2, 2, 1, 3])
    g.setAttribute('impact', this.locations.setUsage(T.DynamicDrawUsage))
    g.instanceCount = 0
    this.material = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { night: p.uniforms.night, sun: p.uniforms.sun },
      vertexShader: `
    uniform vec3 sun;
    varying float opacity,light,age,seed;
    varying vec2 plane;
    attribute vec4 impact;
    void main(){
      age=impact.w;
      plane=position.xy;
      seed=fract(dot(impact.xz,vec2(.612,.87)));
      vec3 center=impact.xyz+vec3(.183*age*age,age*(.117+.125*seed)+.027,age*.097);
      float range=length(center-cameraPosition);
      light=max(0.,dot(sun,normalize(center-cameraPosition)));
      opacity=.316*smoothstep(.0,.076,age)*(1.-smoothstep(.091,.978,age))*(1.-smoothstep(22.,42.,range));
      vec4 view=modelViewMatrix*vec4(center,1.);
      view.xy+=plane*vec2(.133+.478*age,.051+.281*age);
      gl_Position=projectionMatrix*view;
    }`,
      fragmentShader: `
    uniform float night;
    varying float opacity,light,age,seed;
    varying vec2 plane;
    ${vaporNoise}
    void main(){
      vec2 q=plane*vec2(3.72,2.91)-vec2(seed,age)*1.835;
      float f=noise(q)+.532*noise(q*2.43)+.229*noise(q*5.29);
      float a=opacity*(1.-smoothstep(.03,1.,length(plane)))*smoothstep(.343,1.43,f);
      vec3 dust=mix(vec3(.492,.282,.128),vec3(.995,.742,.418),light);
      gl_FragColor=vec4(dust*(1.-night*.796),a);
    }`,
    })
    this.mesh = new T.Mesh(g, this.material)
    this.mesh.name = '蹄下浮尘'
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = 4
    root.add(this.mesh)
  }
  clear() {
    this.geometry.instanceCount = 0
  }
  trace(x: number, y: number, z: number, t: number) {
    const g = this.geometry
    if (g.instanceCount >= this.locations.count) return
    this.locations.setXYZW(g.instanceCount++, x, y, z, t)
  }
  finish() {
    const n = this.geometry.instanceCount
    this.mesh.visible = n > 0
    if (n) {
      this.locations.clearUpdateRanges()
      this.locations.addUpdateRange(0, n * 4)
      this.locations.needsUpdate = true
    }
  }
  dispose() {
    this.geometry.dispose()
    this.material.dispose()
  }
}
