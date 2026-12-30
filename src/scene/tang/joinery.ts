import * as T from 'three'
import type { Pen } from '../pen'

export type XYZ = [number, number, number]
export const enum Surface {
  Lime,
  Wood,
  Pantile,
  Earth,
  Window,
  Lantern,
  Linen,
  Stone,
  Brass,
  Ceramic,
  Brocade,
  Plank,
  Brick,
  Bamboo,
  Coat,
  Border,
  Drape,
  Hair,
  Flesh,
  Face,
  Leather,
  Detail,
  Impressed,
  Paving,
  MouldedTile,
}
const grey = new T.Color()
const cube = new T.BoxGeometry(),
  column = new T.CylinderGeometry(0.5, 0.5, 1, 12),
  globe = new T.SphereGeometry(0.5, 12, 9)
const orient = new T.Quaternion(),
  rotation = new T.Euler(),
  forward = new T.Vector3(0, 1, 0)
const point = new T.Vector3(),
  matrix = new T.Matrix4(),
  size = new T.Vector3()
const vi = (p: XYZ) => new T.Vector3(...p)

// Join small parts into a single reusable template. Normals stay split at timber
// joints. Turned stone and ceramic profiles and swept ribs keep smooth normals.
export class Joinery {
  get vertexCount() {
    return this.attrs.length
  }
  private pos: number[] = []
  private color: number[] = []
  private attrs: number[] = []
  private idx: number[] = []
  private vertex(x: number, y: number, z: number, c: string, s: Surface, ao = 1) {
    this.pos.push(x, y, z)
    grey.set(c)
    this.color.push(grey.r * ao, grey.g * ao, grey.b * ao)
    this.attrs.push(s)
    return this.attrs.length - 1
  }
  private pair(k: number, step: number) {
    this.idx.push(k - step - 1, k - 1, k, k - step - 1, k, k - step)
  }
  form(
    source: T.BufferGeometry,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    c: string,
    s = Surface.Wood,
    yaw = 0,
    pitch = 0,
    roll = 0,
    custom = false,
  ) {
    const attr = source.getAttribute('position'),
      offset = this.attrs.length
    if (!custom) orient.setFromEuler(rotation.set(pitch, yaw, roll, 'YXZ'))
    matrix.compose(point.set(x, y, z), orient, size.set(w, h, d))
    for (let i = 0; i < attr.count; i++) {
      point.fromBufferAttribute(attr, i).applyMatrix4(matrix)
      this.vertex(point.x, point.y, point.z, c, s)
    }
    if (source.index) for (const j of source.index.array) this.idx.push(j + offset)
    else for (let j = 0; j < attr.count; j++) this.idx.push(j + offset)
  }
  box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    c: string,
    s = Surface.Wood,
    yaw = 0,
    pitch = 0,
    roll = 0,
  ) {
    this.form(cube, x, y, z, w, h, d, c, s, yaw, pitch, roll)
  }
  ball(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    c: string,
    s = Surface.Ceramic,
  ) {
    this.form(globe, x, y, z, w, h, d, c, s)
  }
  post(
    x: number,
    y: number,
    z: number,
    width: number,
    height: number,
    c: string,
    s = Surface.Wood,
  ) {
    this.form(column, x, y, z, width, height, width, c, s)
  }
  beam(a: XYZ, b: XYZ, w: number, c: string, s = Surface.Wood, round = false, deep = w) {
    const start = vi(a),
      dir = vi(b).sub(start),
      length = dir.length(),
      mid = start.lerp(vi(b), 0.5)
    orient.setFromUnitVectors(forward, dir.normalize())
    this.form(round ? column : cube, mid.x, mid.y, mid.z, w, length, deep, c, s, 0, 0, 0, true)
  }
  lathe(
    x: number,
    y: number,
    z: number,
    profile: [number, number][],
    c: string,
    s = Surface.Ceramic,
    n = 18,
    k = 1,
  ) {
    for (let j = 0; j < profile.length; j++) {
      const [h, r] = profile[j]
      for (let i = 0; i <= n; i++) {
        const a = (i / n) * Math.PI * 2
        const id = this.vertex(
          x + r * k * Math.cos(a),
          y + h * k,
          z + r * k * Math.sin(a),
          c,
          s,
          j === 0 ? 0.65 : 1,
        )
        if (i * j) this.pair(id, n + 1)
      }
    }
  }
  grid(
    cols: number,
    rows: number,
    fn: (u: number, v: number) => XYZ,
    c: string,
    s: Surface,
    ao?: (u: number, v: number) => number,
  ) {
    for (let j = 0; j <= rows; j++)
      for (let i = 0; i <= cols; i++) {
        const u = i / cols,
          v = j / rows
        const id = this.vertex(...fn(u, v), c, s, ao?.(u, v))
        if (i * j) this.pair(id, cols + 1)
      }
  }
  quad(a: XYZ, b: XYZ, c: XYZ, d: XYZ, hue: string, s = Surface.Wood, shade = 1) {
    const i = this.vertex(...a, hue, s, shade)
    this.vertex(...b, hue, s, shade)
    this.vertex(...c, hue, s, shade)
    this.vertex(...d, hue, s, shade)
    this.idx.push(i, i + 1, i + 2, i, i + 2, i + 3)
  }
  finish() {
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(this.pos, 3))
    geo.setAttribute('color', new T.Float32BufferAttribute(this.color, 3))
    geo.setAttribute('finishId', new T.Float32BufferAttribute(this.attrs, 1))
    geo.setIndex(this.idx)
    geo.computeVertexNormals()
    geo.computeBoundingSphere()
    return geo
  }
}

const surfaceShader = `
 varying vec3 place,unit,axisN;
 varying float surface,variation;
 uniform sampler2D timberMap,finishEarth,rawLinen,clayMap,woodN;
 uniform float afterDark, passing;
 float speck(vec2 p){
   vec3 p3=fract(p.xyx*vec3(.1031,.1030,.0973));
   p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);
 }
 float cloud(vec2 p){
  vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(speck(i),speck(i+vec2(1,0)),f.x),mix(speck(i+vec2(0,1)),speck(i+1.),f.x),f.y);
 }
 float seamLine(float u,float size){
   float w=fwidth(u)+.0001;
   return (1.-smoothstep(size-.5*w,size+.5*w,abs(fract(u+.5)-.5)))*(1.-smoothstep(.22,.95,w));
 }
`
export function coating(p: Pen, far = false) {
  const m = new T.MeshStandardMaterial({ side: T.DoubleSide, vertexColors: true, roughness: 0.87 })
  const timber = p.textures?.get('timber'),
    earth = p.textures?.get('earth')
  m.customProgramCacheKey = () => (far ? 'tang-roofs-far-3' : 'tang-woods-5')
  m.onBeforeCompile = (s) => {
    s.uniforms.timberMap = { value: timber }
    s.uniforms.finishEarth = { value: earth }
    s.uniforms.clayMap = { value: p.textures?.get('clay') }
    s.uniforms.rawLinen = { value: p.textures?.get('linen') }
    s.uniforms.woodN = { value: p.textures?.get('timberN') }
    s.uniforms.afterDark = p.uniforms.night
    s.uniforms.passing = p.uniforms.seconds
    s.vertexShader =
      'attribute float finishId; varying vec3 place,unit,axisN;varying float surface,variation;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `
    #include <begin_vertex>
    surface=finishId;unit=position;axisN=normal;
    #ifdef USE_INSTANCING
     place=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;
     variation=fract(dot(instanceMatrix[3].xz,vec2(.13621,.4267)));
    #else
     place=(modelMatrix*vec4(position,1.)).xyz;variation=.47;
    #endif
   `,
      )
    s.fragmentShader =
      surfaceShader +
      s.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
   #include <color_fragment>
   float lift=0.,lit=0.,polish=.85;
   vec3 tint=diffuseColor.rgb;
   vec3 planeN=abs(axisN);
   vec2 panel=planeN.y>.74?unit.xz:vec2(planeN.x>planeN.z?unit.z:unit.x,unit.y);
   vec2 grainUV=vec2(variation,0.)+panel;
   float dist=length(cameraPosition-place);
   float closeup=1.-smoothstep(35.,112.,dist);
   float finishType=floor(surface+.5);
   ${
     far
       ? `
   tint*=mix(.58,1.,smoothstep(-.2,3.,unit.y));
   if(finishType==0.){
     tint*=vec3(.54,.55,.57)*(.72+.39*variation);
     float grain=seamLine(panel.x*.267,.064);
     float rail=seamLine(panel.y*.241+.191,.067);
     float solarStep=smoothstep(.44,.53,fract(panel.x*.0921+variation));
     tint*=1.-.47*max(grain,rail)-.18*solarStep;
   }else if(finishType==2.){
     tint*=.745+.368*variation;
   }else if(finishType==3.)tint*=.79;
   if(finishType==4.)lit=step(.53,variation)*.185;
   `
       : `
   float low=cloud(grainUV*.87);
   float speckle=texture2D(finishEarth,grainUV*.47).r;
   float lime=texture2D(clayMap,grainUV*.271).r;
   float wood=texture2D(timberMap,grainUV*vec2(.462,.278)).g;
   float grime=1.-smoothstep(-.12,1.17,unit.y+.32*low);
   float patina=.75+.22*low+.31*speckle;
   float grain=clamp(.62+1.65*wood,.55,1.35);
   if(finishType==0.||finishType==3.){
     float stain=cloud(panel*vec2(3.93,.721)+speckle*.5);
     float liftLine=(finishType==3.)?seamLine(panel.y*7.8+.55*low,.04):0.;
     float damp=smoothstep(.56,1.,stain)*.2+grime*.38;
     tint*=patina*(.91-.62*damp-.23*liftLine+.32*(speckle-.3))*(.734+.761*lime);
     lift=(speckle*.028+.0074*low+lime*.036-.003*liftLine)*(finishType==3.?1.:.387);
   }else if(finishType==1.||finishType==11.){
     float board=finishType==11.?seamLine(panel.x*4.57,.021):0.;
     tint*=grain*(.84+.25*low)*(1.-.48*board-.33*grime);
     float fibre=texture2D(woodN,grainUV*vec2(.462,.278)).g;
     float edge=1.-smoothstep(.26,.97,abs(unit.y));
     tint*=.89+.42*(fibre-.41)+.241*smoothstep(.6,.79,low+edge*.245);
     lift=wood*.019-.005*board+.004*fibre;polish=.63;
   }else if(finishType==2.){
     vec2 course=planeN.x>planeN.z?unit.zx:unit.xz;
     vec2 tile=course*vec2(4.14,4.7);
     float t=abs(fract(tile.x+.5)-.5);
     float sharp=1.-smoothstep(.15,.58,fwidth(tile.x));
     float roll=sqrt(max(0.,1.-min(1.,t*t*26.)))*sharp;
     float joint=seamLine(tile.y+.23*step(.23,t),.024);
     float shadow=seamLine(tile.x-.217,.041)+seamLine(tile.x+.217,.041);
     lift=.047*roll-.005*joint-.008*shadow;
     tint*=(1.+.134*roll-.314*shadow-.21*joint)*(.94+.12*low)*mix(1.,.78+.42*speck(floor(tile)),sharp);
     polish=.617;
   }else if(finishType==4.){
     float horizontal=seamLine(panel.y*1.26,.044);
     float strip=max(horizontal,seamLine(panel.x*6.25,.115));
     float burning=step(.39,fract(variation+.411*floor(unit.x*.333)));
     tint=mix(tint,vec3(.045,.018,.008),strip)*grain;
     lift=strip*.008;
     lit=(1.-strip)*burning*(.24+.23*low);
   }else if(finishType==5.){
     float rib=seamLine(panel.y*19.,.065);
     float core=1.-smoothstep(.0,.35,abs(unit.y-.021*sin(variation*70.+passing*2.38)));
     lit=(.417+.846*core+.066*sin(variation*120.+passing*4.))*(1.-rib*.417);
     tint*=.98-.12*rib;
   }else if(finishType==6.||finishType==10.){
     float weave=.041*sin(panel.y*584.)*sin(panel.x*475.)*(1.-smoothstep(.007,.026,fwidth(panel.x)));
     float warp=texture2D(rawLinen,panel*.966).r;
     lift=.0028*warp;
     tint*=(.782+.28*low+.23*speckle+weave)*(.639+warp*.96);
     if(finishType==10.){
      vec2 med=fract((panel.x+panel.y)*vec2(3.,-3.)+panel.y*vec2(0.,6.))-.5;
      float band=smoothstep(.18,.21,length(med))*(1.-smoothstep(.27,.28,length(med)));
      tint=mix(tint,vec3(.57,.314,.098),band*.44*closeup);
     }
   }else if(finishType==22.||finishType==23.){
     vec2 s=finishType==22.?unit.xz/.326:vec2(unit.x,abs(unit.z)-3.4)/.366667+vec2(.5,0.);
     vec2 q=fract(s)-.5;
     float cut=max(seamLine(s.x,.014),seamLine(s.y,.014));
     float a=atan(q.x,q.y),r=length(q);
     float center=1.-smoothstep(.085,.113,r);
     float flower=.51+.49*cos(8.*a);
     float petals=smoothstep(.16,.88,flower)*smoothstep(.072,.149,r)*(1.-smoothstep(.237,.313,r));
     float ring=1.-smoothstep(.009,.021,abs(r-.364));
     float relief=(.67*center+.557*petals+.714*ring)*(1.-smoothstep(.025,.096,fwidth(s.x)+fwidth(s.y)));
     if(finishType==23.)relief*=step(.75,speck(floor(s)+17.));
     float weather=speck(floor(s))*.221;
     tint*=patina*(.86-.44*cut+weather+.27*relief);
     lift=.017*speckle-.009*cut+.008*relief;
   }else if(finishType==7.||finishType==12.){
     vec2 joint=panel/vec2(.4,.109);
     joint.x+=mod(floor(joint.y),2.)*.5;
     float gap=finishType==12.?max(seamLine(joint.y,.026),seamLine(joint.x,.013)):0.;
     float fired=finishType==12.?(.169*speck(floor(joint))-.095)*(1.-smoothstep(.21,.94,fwidth(joint.y))):0.;
     float pat=cloud(panel*vec2(2.31,.374)+.19*low);
     float damp=smoothstep(.61,.834,pat)*(.134+.104*grime);
     tint*=patina*(1.044-.51*gap-.161*grime+fired-damp);
     lift=.014*speckle-.007*gap+.004*fired;
   }else if(finishType==24.){
     // The relief itself is meshed. Only pores and firing variations
     // belong in the surface map on these small ceramic faces.
     float fired=texture2D(finishEarth,grainUV*3.261).r;
     float chip=cloud(panel*148.);
     tint*=.813+.378*fired+.116*chip+.077*low;
     lift=.00074*fired+.00019*chip;polish=.682;
   }else if(finishType==8.||finishType==9.){
     polish=finishType==8.?.31:.34;
     tint*=.81+.23*low+.11*grain;
     lift=.002*speckle;
   }else if(finishType==13.){
     float reeds=seamLine(panel.y*72.,.053);
     tint*=.78+.29*grain-.39*reeds;lift=.0014*reeds;
   }
   `
   }
   diffuseColor.rgb=tint;
   `,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          '#include <roughnessmap_fragment>\nroughnessFactor=polish;',
        )
        .replace(
          '#include <emissivemap_fragment>',
          `
    #include <emissivemap_fragment>
    vec3 wick=vec3(1.,.369,.067);
    if(finishType==5.)wick*=mix(vec3(.811,.448,.298),vec3(1.,1.,.95),smoothstep(.063,.46,diffuseColor.g));
    totalEmissiveRadiance+=lit*(afterDark*2.44+.039)*wick;
   `,
        )
    if (!far)
      s.fragmentShader = s.fragmentShader.replace(
        '#include <normal_fragment_maps>',
        `
    #include <normal_fragment_maps>
    vec3 dp1=dFdx(-vViewPosition),dp2=dFdy(-vViewPosition);
    vec3 r1=cross(dp2,normal),r2=cross(normal,dp1);
    float det=dot(dp1,r1);
    vec3 grad=sign(det)*(dFdx(lift)*r1+dFdy(lift)*r2);
    normal=normalize(normal-grad*(.96*closeup/max(abs(det),1e-8)));
   `,
      )
  }
  return m
}
