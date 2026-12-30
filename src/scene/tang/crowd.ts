import * as T from 'three'
import { HoofDust } from './air'
import { horseback } from './courser'
import { Riders } from './horsemen'
import { outfit, seated, type Role } from './tailor'
import { Caravan } from './camel'
import { companions } from './bazaar'
import { gathering, lightTree, type Spectator } from './festival'
import { randomSource } from '../geometry'
import type { Pen } from '../pen'

const cloth = [
  '#728887',
  '#a09b76',
  '#596c70',
  '#82715a',
  '#5d6470',
  '#7c5736',
  '#4c5856',
  '#c3b188',
  '#51403b',
  '#67594d',
  '#a06442',
  '#a68452',
  '#938673',
  '#7f6040',
  '#a59278',
]
const hues = [
  '#b0573a',
  '#526c76',
  '#878a5b',
  '#933831',
  '#754b5a',
  '#205355',
  '#d38d53',
  '#99613e',
  '#558279',
  '#bd7e54',
  '#8d6943',
  '#624c56',
]
const shawls = [
  '#6b8b78',
  '#ebc288',
  '#e19978',
  '#9d4038',
  '#daac5d',
  '#90a79b',
  '#a65e3d',
  '#b6bd99',
]
const under = [
  '#d8ba8e',
  '#9ea485',
  '#d79759',
  '#ac957d',
  '#c0b297',
  '#d39877',
  '#beb999',
  '#cda791',
  '#c78562',
]
const tint = (n: string) => new T.Color(n)

const roles: Role[] = ['porter', 'official', 'skirt', 'trader', 'elder', 'shawl', 'guard']
export type Citizen = {
  role: Role
  k: number
  phase: number
  skin: number
  speed: number
  coat: T.Color
  trim: T.Color
  drape: T.Color
}
export function tailor(code: number, guard: boolean, k: number): Citizen {
  const r = randomSource(code * 51439 + 773)
  const role: Role = guard
    ? 'guard'
    : roles[[0, 0, 1, 0, 2, 3, 1, 4, 2, 5, 1, 3, 0, 2, 5][Math.floor(r() * 15)]]
  const lady = role === 'skirt' || role === 'shawl',
    port = role === 'porter'
  const choose = (a: string[]) => tint(a[Math.floor(r() * a.length)])
  const coat = guard ? tint('#813122') : choose(lady ? under : role === 'trader' ? hues : cloth)
  const trim = guard ? tint('#c08c43') : choose(lady ? shawls : port ? cloth : under)
  const drape = choose(hues)
  return {
    role,
    k: (lady ? 0.95 : role === 'elder' ? 0.965 : 1) * (0.47 + k * 0.53),
    phase: r() * 6.283,
    skin: 0.823 + r() * 0.264,
    speed: 5.964 + r() * 0.663,
    coat,
    trim,
    drape,
  }
}

const articulation = `
 ${horseback}
 attribute vec3 rig,garment,binding,skirt;
 attribute vec4 gesture;
 varying vec3 baseColor,rest;
 flat varying float kind;varying float detail;
 varying vec2 faceAt;
 attribute float finishId;
 uniform float clock;
 mat2 rotate2(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
 // The elbow bends before the forearm reaches across the stall. Share these
 // angles between the colour and depth passes and the normal rotation.
 vec3 reach(float dir,float walkCycle,float t,float trade,float sale){
    float offer=sale*(dir<0.?1.:.56);
    float flex=.16+.108*walkCycle+(.573+.183*trade)*offer+.049*t;
    float swing=.308*walkCycle-offer*(.326+.116*t)+.04*t;
    if(gesture.y==4.) {
      float a=1.572*clock-gesture.z*3.+.23*gesture.x;
      flex=.512+.281*sin(a+dir*1.035+.5);
      swing=-.356+.241*cos(a+dir*1.3);
      return vec3(flex,swing,.147*dir);
    }
    return vec3(flex,swing,.369*dir*offer);
 }
 float sleeveWave(float dir){
   float rhythm=clock*1.572-gesture.z*3.+.23*gesture.x;
   return dir*(1.081+.724*sin(rhythm+dir*1.294)+.146*cos(rhythm*2.));
 }
 float swayDance(){
   return 1.572*clock-gesture.z*3.+.138*gesture.x;
 }
 vec3 turn(vec3 p) {
   float part=rig.x;
   float h=p.y;
   float phase=gesture.x;
   // Asymmetric eyelid closure and short, staggered gazes. Head and
   // eyelash vertices share the same rig, including the shadow pass.
   if(part==1.&&p.z>.061){
      float cycle=mod(clock+phase*2.423,3.95+.736*sin(phase*13.));
      float blink=smoothstep(.0,.056,cycle)*(1.-smoothstep(.075,.191,cycle));
      float lid=(1.-smoothstep(.0052,.012,abs(h-1.564)))*
        (1.-smoothstep(.011,.019,abs(abs(p.x)-.02851)));
      if(finishId==21.&&abs(h-1.564)<.015){
        p.z-=.015*blink;
        p.x+=.0014*sin(phase+floor(clock*1.68)*2.1);
      }else if(finishId==19.||finishId==17.){
        p.y=mix(p.y,1.562,lid*blink*.964);
      }
      float lips=(1.-smoothstep(.016,.047,abs(p.x)))*
       (1.-smoothstep(1.491,1.516,h))*smoothstep(1.39,1.453,h);
      float talking=step(1.5,gesture.y)*(1.-step(2.5,gesture.y))*smoothstep(-.44,.041,sin(2.31*clock+phase));
      p.y-=lips*talking*(.0028+.0017*cos(23.*clock+phase)+.0014*sin(15.34*clock));
   }
   if(gesture.y==3.){
     float tilt=smoothstep(.871,1.406,h);
     float a=gesture.z;
     if(part==1.)p.xz=rotate2(.117*sin(.849*clock+phase)*smoothstep(1.407,1.562,h))*p.xz;
     p.z+=tilt*(.011*sin(2.*a-.7)+.032);
     p.x-=.015*sin(a)*tilt;
     p.y+=.685;
     return p+seatMotion(a);
   }
   float walk=1.-step(.5,gesture.y);
   float sale=step(1.5,gesture.y)*(1.-step(2.5,gesture.y));
   float angle=clock*gesture.z+phase;
   // A little individual variation in proportions. Keep sleeve fittings,
   // collar, and the cloth below it attached to the same skeleton.
   p.x*=1.+(.064*sin(phase*7.)+.021*cos(phase*18.))*(1.-smoothstep(1.39,1.482,h));
   p.z*=1.+.083*sin(phase*7.)*(1.-smoothstep(1.39,1.482,h));
   float gait=sin(angle)*walk;
   float restT=sin(1.57*clock+phase);
   float breathe=.004*restT+.0014*sin(3.7*clock-phase);
   float dy=.019*(1.-cos(angle*2.))*walk+breathe;
   float dir=(part==3.||part==5.||part==7.)?1.:-1.;
   float left=gait*dir;
   float trade=sin(2.6*clock+phase)+.31*cos(3.37*clock+phase);
   if(part==1.){
      float yaw=.112*sin(clock*.866+phase)+.151*restT*(1.-walk)+gait*.041;
      float nod=.055*restT+.026*walk-sale*(.188+.093*trade);
      if(gesture.y==4.){
        float wave=swayDance();
        nod+=.082+.089*cos(wave*2.);
        yaw+=.31*sin(wave+.42);
      }
      if(gesture.y==5.)nod+=.29+.14*sin(clock*.9+phase);
      float chin=smoothstep(1.453,1.497,h);
      yaw*=chin;nod*=chin;
      p.x*=1.+.039*sin(9.*phase)*chin;
      p.y-=1.45;
      p.xz=rotate2(yaw)*p.xz;
      p.yz=rotate2(-nod)*p.yz;
      p.y+=1.45;
   }else if(part==2.){
      float weight=1.-smoothstep(.17,1.07,h);
      p.z+=weight*(.234*gait*tanh(p.x*12.)+.029*sin(2.*angle+p.x*12.)*walk);
      p.x+=weight*.018*sin(angle-.4)*walk;
      p.y+=weight*walk*(.026+.023*sin(angle*2.+p.x*6.));
   }else if(part==3.||part==4.||part==7.||part==8.){
      vec3 angles=reach(dir,left,restT,trade,sale);
      // At the crook, the sleeve carries the silk. Its loose length hangs
      // from that point, rather than revolving all the way around the torso.
      float freeEnd=part>6.?max(0.,.963-h):0.;
      float armY=h+freeEnd;
      p.y+=freeEnd;
      float weight=1.-smoothstep(1.026,1.176,armY);
      float arm=1.-smoothstep(1.215,1.386,armY);
      p.yz=rotate2(-angles.x*weight)*(p.yz-vec2(1.094,.012))+vec2(1.094,.012);
      p.yz=rotate2(angles.y*arm)*(p.yz-vec2(1.355,0.))+vec2(1.355,0.);
      p.x+=dir*(.038*sale+.014*sin(2.34*clock+phase))*smoothstep(.06,.43,1.374-armY);
      // Bring the palm in from the elbow, leaving the sleeve cap in place.
      vec2 pivot=vec2(dir*.202,.047);
      p.xz=rotate2(angles.z*arm)*(p.xz-pivot)+pivot;
      if(gesture.y==4.){
        vec2 shoulder=vec2(dir*.158,1.334);
        p.xy=rotate2(arm*sleeveWave(dir))*(p.xy-shoulder)+shoulder;
      }
      if(part>6.){
        float sway=.135*sin(2.57*clock+phase+dir+freeEnd*4.73)-.175*walk;
        float ripple=.076*sin(3.91*clock+3.7*freeEnd+dir);
        if(gesture.y==4.) {
          ripple+=.304*cos(swayDance()-freeEnd*3.+dir*1.61);
          sway+=.219*sin(swayDance()+2.31*freeEnd+dir);
        }
        p.y-=freeEnd*(1.-.5*(sway*sway+ripple*ripple));
        p.z+=freeEnd*sway;
        p.x+=freeEnd*ripple;
      }
   }else if(part==5.||part==6.){
      float lift=walk*max(0.,-cos(angle)*dir);
      float knee=.48*lift*lift;
      float hip=-left*.319-knee*.62;
      p.yz=rotate2(knee*(1.-smoothstep(.397,.547,h)))*(p.yz-vec2(.446,0.))+vec2(.446,0.);
      p.yz=rotate2(hip)*(p.yz-vec2(.889,0.))+vec2(.889,0.);
      float toe=1.-smoothstep(.12,.47,h);
      p.y-=toe*((1.-cos(hip))*.823-dy*(.24+lift*.27)-.067*lift-.012*walk);
      p.y=max(.004,p.y);
   }
   float spine=smoothstep(.506,1.282,h);
   p.y+=dy*spine;
   p.x+=spine*(.023*gait+.009*(1.-walk)*restT);
   p.z+=spine*(sale*(.064+.037*trade)+walk*.035);
   p.xz=rotate2(spine*(gait*.103+.039*restT*(1.-walk)))*p.xz;
   // Short alternating side steps. The wide skirt trails the supporting
   // foot, the weight shifts before the shoulder and the raised sleeve.
   if(gesture.y==4.){
     float beat=clock*3.15-gesture.z;
     float lift=max(.0,cos(beat)*dir);
     float toe=1.-smoothstep(.16,1.,h);
     float wave=sin(beat-.163*spine);
     float stepX=.131*wave;
     if(part==5.||part==6.) {
        p.y+=toe*.073*lift;
        stepX+=toe*.054*lift*dir;
     }else if(part==2.)stepX+=toe*.046*cos(beat);
     p.x+=stepX;
     p.y+=.031*spine*(1.-cos(beat*2.));
     p.z+=.067*spine*sin(beat+.48);
     float move=swayDance();
     p.xy=rotate2(-.103*sin(move+.27)*spine)*(p.xy-vec2(.0,.942))+vec2(.0,.942);
     p.xz=rotate2(.379*sin(move)*smoothstep(.0,1.3,h))*p.xz;
   }
   return p;
 }
`

function dyedSilk(pen: Pen, time: { value: number }) {
  const mat = new T.MeshStandardMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    roughness: 0.813,
  })
  const map = pen.textures!.get('faces')
  mat.customProgramCacheKey = () => 'west-market-garments-2'
  mat.onBeforeCompile = (s) => {
    s.uniforms.clock = time
    s.uniforms.skinMap = { value: map }
    s.uniforms.lampTree = { value: lightTree.get(pen) ?? new T.Vector3(0, -1200, 0) }
    s.uniforms.ceremony = pen.uniforms.night
    s.uniforms.lampField = pen.lanterns.lightMap
    s.uniforms.lampOrigin = { value: pen.lanterns.origin }
    s.uniforms.flax = { value: pen.textures!.get('linen') }
    s.vertexShader =
      articulation +
      s.vertexShader
        .replace(
          '#include <beginnormal_vertex>',
          `
      #include <beginnormal_vertex>
      float stepT=clock*gesture.z+gesture.x;
      float swing=sin(stepT)*(1.-step(.5,gesture.y));
      float part=rig.x;
      float isTalking=step(1.5,gesture.y)*(1.-step(2.5,gesture.y));
      float bodyTurn=(swing*.103+.039*sin(1.57*clock+gesture.x)*step(.5,gesture.y))*smoothstep(.506,1.282,position.y);
      if(part==1.){
        float t=sin(clock*1.57+gesture.x);
        objectNormal.xz=rotate2(.112*sin(clock*.866+gesture.x)+.151*t*step(.5,gesture.y)+.041*swing)*objectNormal.xz;
        float talk=sin(2.6*clock+gesture.x)+.31*cos(3.37*clock+gesture.x);
        float gaze=gesture.y==5.?.29+.14*sin(clock*.9+gesture.x):.0;
        objectNormal.yz=rotate2(-.026-.055*t+(.214+.093*talk)*isTalking-gaze)*objectNormal.yz;
      }
      if(part==3.||part==4.||part==7.||part==8.){
        float signD=part==3.||part==7.?1.:-1.;
        float t=sin(clock*1.57+gesture.x);
        float speak=sin(2.6*clock+gesture.x)+.31*cos(3.37*clock+gesture.x);
        vec3 angles=reach(signD,swing*signD,t,speak,isTalking);
        float arm=1.-smoothstep(1.215,1.386,position.y);
        float cover=part>6.?smoothstep(.871,1.026,position.y):1.;
        float flex=angles.y*arm-angles.x*(1.-smoothstep(1.026,1.176,position.y));
        objectNormal.yz=rotate2(cover*flex)*objectNormal.yz;
        objectNormal.xz=rotate2(arm*angles.z)*objectNormal.xz;
        if(gesture.y==4.)objectNormal.xy=rotate2(arm*cover*sleeveWave(signD))*objectNormal.xy;
      }
      objectNormal.xz=rotate2(bodyTurn)*objectNormal.xz;
      if(gesture.y==4.){
        float dance=swayDance();
        objectNormal.xy=rotate2(-.103*sin(dance+.27)*smoothstep(.506,1.282,position.y))*objectNormal.xy;
        objectNormal.xz=rotate2(.379*sin(dance)*smoothstep(.0,1.3,position.y))*objectNormal.xz;
      }
      if(gesture.y==3.)objectNormal=vec3(normal);
   `,
        )
        .replace(
          '#include <begin_vertex>',
          `
    vec3 transformed=turn(position);
    rest=position;kind=finishId;faceAt=rig.yz;
    if(part==7.||part==8.)faceAt.x+=2.;
    baseColor=finishId==14.?garment:finishId==15.?binding:finishId==16.?skirt:vec3(1.);
    detail=gesture.w;
   `,
        )
    s.fragmentShader =
      `
    uniform sampler2D skinMap,flax;
    uniform vec3 lampTree;
    uniform float ceremony;
    uniform vec3 lampOrigin;
    uniform sampler2D lampField;
    varying vec3 rest,baseColor;
    flat varying float kind;varying float detail;
    varying vec2 faceAt;
   ` +
      s.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
    #include <color_fragment>
    bool stole=faceAt.x>1.5;
    vec2 weave=faceAt-vec2(2.,0.);
    vec2 fabric=stole?weave*vec2(.127,1.316):vec2(rest.x+rest.z*.45,rest.y);
    vec3 c=diffuseColor.rgb;
    float spec=.87;
    if(kind==19.){
     vec3 skinTone=texture2D(skinMap,faceAt).rgb;
     c=skinTone*vec3(.994,.864,.712)*detail;
     float f=clamp((rest.y-1.421)/.282,.0,1.);
     c*=.718+.323*smoothstep(.077,.277,f);
     c*=1.-.208*smoothstep(.564,.727,f);
     float cheek=length((vec2(abs(rest.x),rest.y)-vec2(.043,1.536))*vec2(1.,1.34));
     c*=mix(vec3(1.04,.942,.876),vec3(1.),smoothstep(.01,.036,cheek));
     float lips=length((vec2(rest.x,rest.y)-vec2(0.,1.505))*vec2(1.,2.46));
     c*=mix(vec3(1.034,.79,.751),vec3(1.),smoothstep(.008,.022,lips));
     spec=.683;
     float ear=abs(rest.x);
     float ambientSkin=1.-.113*smoothstep(.064,.099,ear);
     c*=ambientSkin;
    }else if(kind==18.){
     c*=detail;
     // Match the exposed neck to the warmer jaw in skylight.
     float neck=smoothstep(1.36,1.441,rest.y);
     c*=mix(.96,1.12,neck);
     c*=mix(vec3(1.),vec3(1.073,1.168,1.232),neck);
     spec=.71;
    }else if(kind==14.||kind==15.||kind==16.){
     float h=rest.y;
     float flaxValue=texture2D(flax,fabric*2.89).r;
     float quality=1.-smoothstep(.002,.008,fwidth(rest.x)+fwidth(rest.z));
     float thread=sin(rest.x*2852.)*.066+sin(rest.y*1804.)*.048;
     float fold=cos(118.*h+8.*sin(6.*rest.z)+18.*rest.x);
     c*=baseColor*(.591+flaxValue*.748+.047*fold+.034*cos(64.*h)+thread*quality);
     if(kind==15.||kind==16.){
      vec2 uv=(fabric*vec2(16.,21.));
      uv.x+=.5*mod(floor(uv.y),2.);
      vec2 center=(fract(uv)-.5);
      float theta=atan(center.y,center.x);
      float ring=length(center)*(1.+.14*cos(theta*6.));
      float pattern=smoothstep(.212,.249,ring)*(1.-smoothstep(.251,.306,ring));
      pattern+=.479*smoothstep(.108,.132,ring)*(1.-smoothstep(.14,.159,ring));
      float diamond=1.-smoothstep(.072,.124,length(center));
      float show=1.-smoothstep(.044,.278,fwidth(uv.y));
      c=mix(c,vec3(.562,.318,.116),show*(pattern*.397+diamond*.612));
     }
     c*=mix(.551,1.,smoothstep(.016,.392,h));
     c*=mix(.621,.993,smoothstep(.012,.074,abs(h-1.021)+.074*step(.197,abs(rest.x))));
     c*=.937+.076*cos(rest.y*63.+sin(rest.z*33.)*1.58);
     float foldEdge=(abs(rest.x)-.163);
     c*=1.-.32*(1.-smoothstep(.007,.061,abs(foldEdge)))*smoothstep(1.1,1.24,h)*(1.-smoothstep(1.31,1.41,h));
     spec=kind==14.?.746:.536;
     if(stole){
       // Use material coordinates all the way along the binding, so its
       // narrow woven stripe stays on the selvedge when an arm is raised.
       float edge=min(min(weave.x,1.-weave.x),10.*(1.-weave.y));
       float size=max(.003,fwidth(edge));
       float piping=1.-smoothstep(.008,.008+size,abs(edge-.067));
       float hem=1.-smoothstep(.084,.084+size,edge);
       c=mix(c,c*vec3(.767,.431,.276),hem*.82);
       c=mix(c,vec3(.911,.497,.113),piping*.73*(1.-smoothstep(.04,.2,size)));
       spec=.474;
     }
    }else if(kind==17.){
     c*=.79+.121*cos(rest.x*472.+rest.y*219.)+.106*sin(rest.z*131.+rest.y*114.);
     spec=.52;
    }else if(kind==21.&&rest.y>1.55&&rest.y<1.58){
     spec=.27;
    }else if(kind==6.){
      c*=.567+.811*texture2D(flax,fabric*3.42).r;
      c*=.914+.091*sin(rest.y*291.+sin(rest.x*94.));
      spec=.871;
    }else if(kind==8.)spec=.357;
    diffuseColor.rgb=c;
   `,
        )
        .replace(
          '#include <lights_fragment_end>',
          `
    #include <lights_fragment_end>
    // Collective warm key from the low rings, in addition to the
    // individually baked five-branch lamps. Preserve pigment and specular.
    if(ceremony>.0){
      vec3 delta=(viewMatrix*vec4(lampTree,1.)).xyz+vViewPosition;
      float range=length(delta);
      float energy=(1.-smoothstep(12.,48.,range))*ceremony;
      vec3 dir=delta/max(.01,range);
      float lambert=max(.0,dot(dir,normal));
      vec3 warm=vec3(1.,.445,.198)*energy;
      reflectedLight.directDiffuse+=warm*diffuseColor.rgb*(1.32*lambert+.15);
      float silk=pow(max(.0,dot(normal,normalize(dir+normalize(vViewPosition)))),23.);
      reflectedLight.directSpecular+=warm*silk*.075;
      // Interpolate the baked light at the height of the sleeve or face.
      vec3 w=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz-lampOrigin;
      if(max(abs(w.x),abs(w.z))<510.&&abs(w.y)<12.){
        vec4 radiance=texture2D(lampField,.5+w.xz/1024.);
        float key=mix(radiance.r,radiance.g,smoothstep(.14,4.,w.y));
        vec3 up=vec3(.0,1.,.0);
        float shoulder=dot(normal,mat3(viewMatrix)*up);
        reflectedLight.indirectDiffuse+=ceremony*key*vec3(.596,.346,.138)*diffuseColor.rgb*max(.11,.574+shoulder);
      }
    }
    // Approximate diffuse scattering with a warm return from the surrounding
    // lit skin. Pigment and eyelash detail keep separate specular responses.
    if(kind==19.||kind==18.){
      float edge=pow(1.-max(0.,dot(normal,normalize(vViewPosition))),3.);
      vec3 pink=vec3(.145,.077,.051)*diffuseColor.rgb*clamp(1.-edge,.13,1.);
      reflectedLight.indirectDiffuse+=pink*sqrt(max(reflectedLight.indirectDiffuse.r,.0));
    }else if(kind==17.||kind==15.||kind==16.){
      float edge=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),4.);
      float sheen=kind==17.?.36:.117;
      reflectedLight.indirectSpecular+=sheen*edge*sqrt(max(vec3(0.),reflectedLight.indirectDiffuse));
    }
    `,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          '#include <roughnessmap_fragment>\nroughnessFactor=spec;',
        )
    s.fragmentShader = s.fragmentShader.replace(
      '#include <normal_fragment_maps>',
      `
     #include <normal_fragment_maps>
     // Keep the moving sleeve and knee highlights aligned with the skin.
     if(kind>=14.&&kind<=16.){
       vec3 n=cross(dFdx(vViewPosition),dFdy(vViewPosition));
       normal=normalize(normal*.861+.139*n*inversesqrt(max(1.e-20,dot(n,n))));
     }
    `,
    )
  }
  return mat
}
type SetOfParts = {
  mesh: T.InstancedMesh
  garment: T.InstancedBufferAttribute
  binding: T.InstancedBufferAttribute
  skirt: T.InstancedBufferAttribute
  gesture: T.InstancedBufferAttribute
}
export class Crowd {
  private time = { value: 0 }
  private depth = new T.MeshDepthMaterial({ side: T.DoubleSide, depthPacking: T.RGBADepthPacking })
  private material: T.MeshStandardMaterial
  private panels = new Map<string, SetOfParts>()
  private actor = new T.Object3D()
  private extras
  private footprints: T.InstancedMesh<T.PlaneGeometry, T.MeshBasicMaterial>
  private box = new T.Sphere()
  private staticProps: number
  private audience: { at: Spectator; model: Citizen }[]
  private hoofDust: HoofDust
  caravan?: Caravan
  riders: Riders
  private equestrians = Array.from({ length: 18 }, (_, j) => {
    const person = tailor(613 * j + 218, false, 1)
    person.role = j % 3 === 0 ? 'official' : 'guard'
    person.coat = tint(
      ['#577769', '#314f68', '#7d5336', '#90492e', '#6d7855', '#724736', '#a58662'][j % 7],
    )
    person.trim = tint(['#d7a26a', '#ab9769', '#ab683b'][j % 3])
    return person
  })
  private driver = tailor(1708, false, 1.017)
  constructor(
    public pen: Pen,
    private root: T.Group,
    count: number,
  ) {
    this.material = dyedSilk(pen, this.time)
    this.depth.onBeforeCompile = (s) => {
      s.uniforms.clock = this.time
      s.vertexShader =
        articulation +
        s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed=turn(position);')
    }
    this.extras = (companions.get(pen) ?? []).map((at, i) => ({
      at,
      model: tailor(2267 * i + 143 * at.style, false, 0.936 + 0.007 * (i % 23)),
    }))
    this.riders = new Riders(pen, root)
    this.hoofDust = new HoofDust(pen, root)
    this.audience = (gathering.get(pen) ?? []).map((at, i) => {
      const model = tailor(9034 + 37 * i, false, 0.95 + 0.05 * Math.sin(i))
      if (at.linked) {
        model.role = i % 3 ? 'shawl' : 'skirt'
        model.k = 0.963
        model.coat = tint(under[i % under.length])
        model.drape = tint(hues[i % hues.length])
        model.trim = tint(shawls[i % shawls.length])
      }
      return { at, model }
    })
    this.staticProps = count + this.extras.length + this.audience.length + 1 + this.riders.count
    if (pen.city.sites.some((f) => f.id === 'xishi')) this.caravan = new Caravan(pen, root)
    const plane = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
    const shadow = new T.MeshBasicMaterial({
      color: 0x1a0e07,
      transparent: true,
      opacity: 0.51,
      depthWrite: false,
    })
    shadow.onBeforeCompile = (s) => {
      s.vertexShader =
        'varying vec2 foot;\n' +
        s.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nfoot=position.xz;',
        )
      s.fragmentShader =
        'varying vec2 foot;\n' +
        s.fragmentShader.replace(
          '#include <color_fragment>',
          '#include <color_fragment>\ndiffuseColor.a*=1.-smoothstep(.031,.494,length(foot));',
        )
    }
    // Room for the four travelling foot contacts in addition to each
    // animal's broad sky occlusion. All share the same single draw call.
    this.footprints = new T.InstancedMesh(
      plane,
      shadow,
      this.staticProps + 4 * this.riders.count + 20,
    )
    this.footprints.frustumCulled = false
    root.add(this.footprints)
  }
  private parts(key: string, role: Role, near: boolean) {
    const prev = this.panels.get(key)
    if (prev) return prev
    const g = key.startsWith('riding') ? seated(role, near) : outfit(role, near),
      size = this.staticProps
    const batch = (name: string, dim = 3) => {
      const attr = new T.InstancedBufferAttribute(new Float32Array(size * dim), dim)
      g.setAttribute(name, attr)
      attr.setUsage(T.DynamicDrawUsage)
      return attr
    }
    const mesh = new T.InstancedMesh(g, this.material, size)
    const parts = {
      mesh,
      gesture: batch('gesture', 4),
      garment: batch('garment'),
      binding: batch('binding'),
      skirt: batch('skirt'),
    }
    mesh.name = key
    mesh.count = 0
    mesh.frustumCulled = false
    mesh.receiveShadow = true
    mesh.castShadow = true
    mesh.customDepthMaterial = this.depth
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    this.panels.set(key, parts)
    this.root.add(mesh)
    return parts
  }
  begin(t: number, camera: T.Camera, low: boolean, view: T.Frustum) {
    this.time.value = t
    for (const b of this.panels.values()) b.mesh.count = 0
    this.footprints.count = 0
    this.hoofDust.clear()
    this.riders.update(t, camera, low, view, (style, x, y, z, yaw, ds, phase, k) => {
      this.place(this.equestrians[style], x, y, z, yaw, ds, 3, low, phase, k)
    })
    this.caravan?.update(
      t,
      camera,
      (at) => {
        const d = this.box.center.set(at.x, at.y, at.z).distanceToSquared(camera.position)
        this.place(this.driver, at.x, at.y + 0.024, at.z, at.a, d, 0, low)
      },
      ({ x, y, z, a }, k, angle, still) => {
        this.contact(x, y + 0.044, z, a, 1.64 * k, 3.11 * k)
        if ((x - camera.position.x) ** 2 + (z - camera.position.z) ** 2 < 44 ** 2)
          this.feet(x, y + 0.046, z, a, k, angle, true, still)
      },
    )
  }
  place(
    person: Citizen,
    x: number,
    y: number,
    z: number,
    yaw: number,
    distance: number,
    action: number,
    low: boolean,
    phase = person.speed,
    k = person.k,
  ) {
    const near = distance < (action >= 4 ? (low ? 6.5 : 10.6) : low ? 12.8 : 19.8) ** 2
    const set = this.parts(
      (action === 3 ? 'riding' : '') + person.role + Number(near),
      person.role,
      near,
    )
    const a = this.actor,
      j = set.mesh.count++
    a.position.set(x, y - 0.016, z)
    a.rotation.set(0, yaw, 0)
    a.scale.setScalar(k)
    a.updateMatrix()
    set.mesh.setMatrixAt(j, a.matrix)
    const { coat, trim, drape } = person
    set.gesture.setXYZW(j, person.phase, action, phase, person.skin)
    set.garment.setXYZ(j, coat.r, coat.g, coat.b)
    set.binding.setXYZ(j, trim.r, trim.g, trim.b)
    set.skirt.setXYZ(j, drape.r, drape.g, drape.b)
    if (action === 3) {
      this.contact(x, y + 0.018, z, yaw, 1.521 * k, 2.84 * k)
      if (distance < 44 ** 2) this.feet(x, y + 0.019, z, yaw, k, phase, false, false)
    } else this.contact(x, y + 0.018, z, yaw, 0.921, 0.823)
  }
  private contact(x: number, y: number, z: number, yaw: number, width: number, len: number) {
    const a = this.actor
    a.position.set(x, y, z)
    a.scale.set(width, 1, len)
    a.rotation.set(0, yaw, 0)
    a.updateMatrix()
    this.footprints.setMatrixAt(this.footprints.count++, a.matrix)
  }
  // Match the stance interval, stride length and phase offsets of the GPU
  // skin in camel.ts and courser.ts. The lifted foot loses its contact patch.
  private feet(
    x: number,
    y: number,
    z: number,
    yaw: number,
    k: number,
    phase: number,
    camel: boolean,
    still: boolean,
  ) {
    const s = Math.sin(yaw),
      c = Math.cos(yaw),
      stance = camel ? 0.59 : 0.615
    const dusty = !still && Math.abs(y - this.pen.ground.elevation(x, z)) < 0.176
    for (let j = 0; j < 4; j++) {
      const right = (j & 1) === 0,
        front = camel ? j < 2 : j >= 2
      const f =
        phase / (2 * Math.PI) +
        (right ? 0 : 0.5) +
        (camel ? (front ? 0 : 0.26 / (2 * Math.PI)) : front ? -0.25 : 0)
      const t = f - Math.floor(f)
      const side = (right ? 1 : -1) * (front ? 0.169 : 0.18) * k
      const along = camel ? (front ? 0.68 : -0.764) : front ? 0.537 : -0.626
      const d = (along + (still ? 0 : (0.5 - t / stance) * (camel ? 0.756 : 1.0578))) * k
      if (dusty) this.hoofDust.trace(x + side * c + d * s, y - 0.031, z + d * c - side * s, t)
      if (still || t <= stance)
        this.contact(x + side * c + d * s, y, z + d * c - side * s, yaw, 0.32 * k, 0.438 * k)
    }
  }
  finish(camera: T.Camera, frustum: T.Frustum, low: boolean) {
    const pos = camera.position
    this.box.radius = 1.58
    for (const { at, model } of this.extras) {
      const { x, y, z, a, pose } = at
      const range = pos.distanceToSquared(this.box.center.set(x, y + 0.91, z))
      if (range > (low ? 92 : 148) ** 2 || !frustum.intersectsSphere(this.box)) continue
      this.place(model, x, y, z, a, range, pose === 'patron' ? 1 : 2, low)
    }
    if (this.pen.uniforms.night.value > 0.35) {
      for (const { at, model } of this.audience) {
        const { x, y, z, a } = at
        const range = pos.distanceToSquared(this.box.center.set(x, y + 0.91, z))
        if (range > (low ? 116 : 201) ** 2 || !frustum.intersectsSphere(this.box)) continue
        this.place(model, x, y + 0.02, z, a, range, at.linked ? 4 : 5, low, at.step)
      }
    }
    for (const b of this.panels.values()) {
      b.mesh.visible = b.mesh.count > 0
      if (!b.mesh.count) continue
      for (const attr of [b.mesh.instanceMatrix, b.gesture, b.garment, b.binding, b.skirt]) {
        attr.clearUpdateRanges()
        attr.addUpdateRange(0, b.mesh.count * attr.itemSize)
        attr.needsUpdate = true
      }
    }
    this.hoofDust.finish()
    this.footprints.visible = this.footprints.count > 0
    this.footprints.instanceMatrix.clearUpdateRanges()
    if (this.footprints.count)
      this.footprints.instanceMatrix.addUpdateRange(0, this.footprints.count * 16)
    this.footprints.instanceMatrix.needsUpdate = true
  }
  dispose() {
    for (const { mesh } of this.panels.values()) {
      mesh.dispose()
      mesh.geometry.dispose()
    }
    this.hoofDust.dispose()
    this.riders.dispose()
    this.caravan?.dispose()
    this.material.dispose()
    this.depth.dispose()
    this.footprints.geometry.dispose()
    this.footprints.material.dispose()
    this.footprints.dispose()
  }
}
