import * as T from 'three'
import type { Uniforms } from './surfaces'

// The camera writes linear light plus depth once. One small buffer carries both the
// highlights (RGB) and an occlusion mask (A) for the sun. No image overlays.
const triangle = new T.BufferGeometry()
triangle.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3))
const vertexShader = `varying vec2 st;
 void main(){st=.5+.5*position.xy;gl_Position=vec4(position,1.);}`
const header = `
 varying vec2 st;
 uniform sampler2D source,zBuffer,glow,lanterns;
 uniform mat4 eye;
 uniform float night,bloom,wet,gain,visibility,focus,clockTime;
 uniform vec2 px,clips,field,solar;
 float depthAt(vec2 xy){
  float z = texture2D(zBuffer,xy).x;
  return clips.x*clips.y/(clips.y+z*(clips.x-clips.y));
 }
 float luma(vec3 c){return dot(c,vec3(.213,.715,.072));}
 float rand(vec2 xy){return fract(52.982*fract(dot(xy,vec2(.06711056,.00583715))));}
`
const threshold =
  header +
  `
 void main(){
   vec4 a=vec4(0.);
   for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
     vec2 p=st+vec2(float(i),float(j))*px*1.46;
     vec3 c=texture2D(source,p).rgb;
     float k=max(max(c.r,c.g),c.b);
     float h=max(.0,k-(.87-.37*night));
     a+=vec4(min(vec3(4.5),c)*(h/(h+.65)),smoothstep(460.,1440.,depthAt(p)));
   }
   gl_FragColor=a/9.;
 }
`
const grade =
  header +
  `
 vec3 samplePoint(vec2 p){
   return vec3((p*2.-1.)*field,-1.)*depthAt(p);
 }
 float ambient(vec3 center,float dice){
   float z=-center.z;
   if(z>260.)return 1.;
   vec2 x=vec2(px.x,0.),y=vec2(0.,px.y);
   vec3 u=samplePoint(st+x)-center,d=center-samplePoint(st-x);
   vec3 l=samplePoint(st+y)-center,r=center-samplePoint(st-y);
   vec3 n=cross(abs(u.z)<abs(d.z)?u:d,abs(l.z)<abs(r.z)?l:r);
   n*=inversesqrt(max(dot(n,n),1.e-19));
   float h=dice*6.283185;
   vec2 v=vec2(cos(h),sin(h));
   float size=clamp(.79+z*.023,.12,4.98);
   float radius=clamp(size/(2.*z*field.y*px.y),3.1,46.);
   float sum=.0;
   for(int i=0;i<SAMPLES;i++){
     float t=(float(i)+.6)/float(SAMPLES);
     vec3 p=samplePoint(st+v*px*(1.31+t*t*radius))-center;
     float rr=dot(p,p);
     float cosine=dot(p,n)*inversesqrt(max(rr,.000001));
     float e=size*(.35+.75*t);
     sum+=max(.0,cosine-.115)*max(.0,1.-rr/(e*e))*smoothstep(.00002,.00028,rr);
     v=mat2(-.73737,.67549,-.67549,-.73737)*v;
   }
   return 1.-min(.71,sum*2.61/float(SAMPLES))*(1.-smoothstep(122.,260.,z));
 }
 vec3 halation(){
   vec3 b=texture2D(glow,st).rgb;
   for(int i=0;i<8;i++){
     float phi=.7854*float(i);
     vec2 v=vec2(cos(phi),sin(phi))*px*5.6;
     b+=texture2D(glow,st+v).rgb*.82+texture2D(glow,st+v*2.44).rgb*.47;
   }
   return b*.093;
 }
 vec3 shaft(float dice){
   if(visibility<.005)return vec3(.0);
   vec2 dir=solar-st;
   float range=length(dir*vec2(field.x/field.y,1.));
   float v=exp(-3.74*range)*visibility;
   float t=.0;
   for(int i=0;i<14;i++){
     vec2 q=st+dir*(float(i)+dice)*.067;
     t+=texture2D(glow,q).a;
   }
   vec3 sun=mix(vec3(1.,.666,.337),vec3(.48,.74,1.),night);
   return v*sun*(.081+.027*t);
 }
 vec3 rolloff(vec3 c) {
    c*=.795;
    return clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0.,1.);
 }
 void main(){
    float dice=rand(gl_FragCoord.xy);
    vec3 P=samplePoint(st);
    vec3 image=texture2D(source,st).rgb;
    float z=-P.z;
    float coc=focus>0.?clamp(abs(z-focus)/(z+.001)-.45,.0,1.):.0;
    if(coc>.02){
     vec2 d=px*coc*1.68;
     image=(image*2.+texture2D(source,st+d).rgb+texture2D(source,st-d).rgb+
       texture2D(source,st+d*vec2(1.,-1.)).rgb+texture2D(source,st+d*vec2(-1.,1.)).rgb)/6.;
    }
    float occlusion=ambient(P,dice);
    vec3 c=image*occlusion;
    if(night>.001 && z<320.){
      vec3 W=(eye*vec4(P,1.)).xyz;
      vec4 fieldLight=texture2D(lanterns,.5+W.xz/1024.);
      float light=mix(fieldLight.r,fieldLight.g,smoothstep(.14,4.,W.y));
      light=mix(light,fieldLight.b,smoothstep(4.,9.,W.y));
      light=mix(light,fieldLight.a,smoothstep(9.,16.,W.y));
      float halo=light*(1.12+.04*sin(clockTime*3.51+W.x*.41)+.031*sin(clockTime*2.21-W.z*.24));
      halo*=night*night*(1.-smoothstep(14.,25.,W.y))*(1.-smoothstep(113.,320.,z));
      vec3 bronze=vec3(1.,.376,.079);
      c+=halo*bronze*(vec3(.071)+.83*sqrt(max(c,vec3(.0))))*occlusion;
    }
    float Y=luma(c);
    c=mix(vec3(Y),c,.96-.09*wet);
    c+=halation()*(.32+.28*night)*bloom;
    c+=shaft(dice);
    c=rolloff(max(c*gain,vec3(.0)));
    // Subtle dye separation. Keep deep eaves legible, preserve lamp reds and sky detail.
    float shade=1.-smoothstep(.04,.57,luma(c));
    c*=mix(vec3(1.055,1.017,.966),vec3(.914,.999,1.067),shade);
    c+=vec3(.004,.007,.011)*shade;
    vec2 a=st-.5;
    c*=1.-.51*dot(a,a)*(.62+dot(a,a));
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
    gl_FragColor.rgb+=(dice-.5)*.012;
 }
`

export class Film {
  private pass = new T.Camera()
  private capture: T.WebGLRenderTarget
  private glow: T.WebGLRenderTarget
  private first: T.Mesh<T.BufferGeometry, T.ShaderMaterial>
  private grade: T.Mesh<T.BufferGeometry, T.ShaderMaterial>
  private clips = new T.Vector2()
  private field = new T.Vector2()
  private eye = new T.Matrix4()
  lanterns: { value: T.Texture | null } = { value: null }
  private px = new T.Vector2()
  private solar = new T.Vector2()
  private visibility = { value: 0 }
  private pos = new T.Vector3()
  private dir = new T.Vector3()
  focus = { value: 0 }
  constructor(
    private renderer: T.WebGLRenderer,
    private lights: Uniforms,
    low: boolean,
  ) {
    const hdr = renderer.extensions.has('EXT_color_buffer_float')
    const type = hdr ? T.HalfFloatType : T.UnsignedByteType
    this.capture = new T.WebGLRenderTarget(1, 1, {
      type,
      samples: low ? 0 : 2,
      depthTexture: new T.DepthTexture(1, 1, T.UnsignedIntType),
    })
    this.glow = new T.WebGLRenderTarget(1, 1, { depthBuffer: false, type })
    const uniforms = {
      source: { value: this.capture.texture },
      eye: { value: this.eye },
      lanterns: this.lanterns,
      zBuffer: { value: this.capture.depthTexture },
      glow: { value: this.glow.texture },
      night: lights.night,
      bloom: { value: 1 },
      wet: lights.wet,
      visibility: this.visibility,
      focus: this.focus,
      clockTime: lights.seconds,
      px: { value: this.px },
      clips: { value: this.clips },
      field: { value: this.field },
      solar: { value: this.solar },
      gain: lights.ambient,
    }
    const make = (fragmentShader: string) => {
      const material = new T.ShaderMaterial({
        uniforms,
        defines: { SAMPLES: low ? 6 : 12 },
        vertexShader,
        fragmentShader,
        depthTest: false,
        depthWrite: false,
        blending: T.NoBlending,
        toneMapped: false,
      })
      const pass = new T.Mesh(triangle, material)
      pass.frustumCulled = false
      return pass
    }
    this.first = make(threshold)
    this.grade = make(grade)
  }
  resize() {
    let { width: w, height: h } = this.renderer.domElement
    w = Math.max(1, w)
    h = Math.max(1, h)
    this.capture.setSize(w, h)
    this.glow.setSize(Math.ceil(w / 4), Math.ceil(h / 4))
    this.px.set(1 / w, 1 / h)
  }
  draw(scene: T.Scene, camera: T.PerspectiveCamera) {
    const renderer = this.renderer
    const k = Math.tan((camera.fov * Math.PI) / 360)
    this.eye.copy(camera.matrixWorld)
    this.field.set(k * camera.aspect, k)
    this.clips.set(camera.near, camera.far)
    this.pos.copy(camera.position).addScaledVector(this.lights.sun.value, 2300).project(camera)
    this.solar.set(this.pos.x * 0.5 + 0.5, this.pos.y * 0.5 + 0.5)
    const d = camera.getWorldDirection(this.dir).dot(this.lights.sun.value)
    this.visibility.value =
      T.MathUtils.smoothstep(d, 0.46, 0.87) *
      (1 - this.lights.wet.value * 0.68) *
      (1 - this.lights.night.value * 0.73)
    renderer.info.reset()
    renderer.setRenderTarget(this.capture)
    renderer.render(scene, camera)
    renderer.setRenderTarget(this.glow)
    renderer.render(this.first, this.pass)
    renderer.setRenderTarget(null)
    renderer.render(this.grade, this.pass)
  }
}
