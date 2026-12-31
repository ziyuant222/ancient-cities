import { paintedBeam } from './tilework'
import { ornament } from './craft'
import * as T from 'three'
import { foliageMaterial } from './woods'
export const finishes = [
  'clay',
  'pottery',
  'linen',
  'tea',
  'wine',
  'silkSign',
  'reed',
  'relief',
  'bronze',
  'roll',
  'brick',
  'ashlar',
  'rammed',
  'slab',
  'laneBrick',
  'songBrick',
  'rim',
  'darkRim',
  'glaze',
  'iron',
  'hexi',
  'lacquer',
  'timber',
  'plank',
  'tile',
  'lantern',
  'window',
  'lattice',
  'dust',
  'stone',
  'turf',
  'bark',
  'rock',
  'shadow',
  'leaves',
  'needles',
  'trails',
  'grass',
  'banner',
] as const
export type Finish = (typeof finishes)[number]
export type Season = 'dusk' | 'sun' | 'afternoon' | 'overcast'
export const lightState = () => ({
  plain: { value: 0 },
  night: { value: 0 },
  seconds: { value: 0 },
  sun: { value: new T.Vector3(-0.8, 0.49, -0.19).normalize() },
  mist: { value: new T.Color('#ffebd7') },
  wet: { value: 0 },
  ambient: { value: 1 },
})
export type Uniforms = ReturnType<typeof lightState>

// Texture lifetime is tied to the renderer. Four city scenes can reuse one surface library.
export class Textures {
  private cache = new Map<string, T.Texture>()
  private loader = new T.TextureLoader()
  private tasks = new Set<Promise<void>>()
  changed = true
  failures = new Set<string>()
  constructor(private renderer: T.WebGLRenderer) {}
  get(id: string) {
    const saved = this.cache.get(id)
    if (saved) return saved
    let ready!: () => void
    const task = new Promise<void>((r) => (ready = r))
    this.tasks.add(task)
    const done = () => {
      this.tasks.delete(task)
      this.changed = true
      ready()
    }
    const tex = this.loader.load(
      import.meta.env.BASE_URL + 'film/' + id + '.webp',
      done,
      undefined,
      () => {
        this.failures.add(id)
        console.warn('Unavailable texture', id)
        done()
      },
    )
    tex.name = id
    tex.wrapS = tex.wrapT = T.RepeatWrapping
    tex.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy())
    if (!id.endsWith('N')) tex.colorSpace = T.SRGBColorSpace
    this.cache.set(id, tex)
    return tex
  }
  track(name: string, loading: Promise<void>) {
    const task = loading
      .catch((reason) => {
        this.failures.add(name)
        console.warn('Unavailable scene asset', name, reason)
      })
      .finally(() => {
        this.tasks.delete(task)
        this.changed = true
      })
    this.tasks.add(task)
  }
  pending() {
    return Promise.all([...this.tasks])
  }
}

export const relief = {
  clay: ['clay', 0.115, 2.55, 0.86, 0.27],
  timber: ['timber', 0.126, 2.25, 0.74, 0.47],
  plank: ['timber', 0.126, 2.4, 0.78, 0.51],
  bark: ['bark', 0.043, 1.46, 0.95, 1.2],
  dust: ['earth', 0.272, 3.86, 0.89, 0.76],
  turf: ['turf', 0.211, 4.2, 0.93, 1.1],
  rammed: ['earth', 0.272, 3.36, 0.95, 0.26],
} as const

const lettering = new Map<string, T.Texture>()
function shopSign(glyph: string) {
  if (typeof document === 'undefined') return null
  const saved = lettering.get(glyph)
  if (saved) return saved
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 368
  const g = c.getContext('2d')!
  g.fillStyle = '#f6e5bc'
  g.fillRect(0, 0, 256, 368)
  g.strokeStyle = glyph === '茶' ? '#394e45' : '#7e3923'
  g.lineWidth = 13
  g.strokeRect(7, 7, 242, 354)
  g.lineWidth = 3
  g.strokeRect(22, 22, 212, 324)
  g.beginPath()
  g.ellipse(128, 182, 91, 99, 0, 0, Math.PI * 2)
  g.stroke()
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillStyle = '#291e15'
  g.font = 'bold 162px STKaiti,KaiTi,Songti SC,serif'
  g.fillText(glyph, 128, 189)
  const t = new T.CanvasTexture(c)
  t.colorSpace = T.SRGBColorSpace
  t.anisotropy = 4
  lettering.set(glyph, t)
  return t
}

export function paint(
  type: Finish,
  u: Uniforms,
  textures?: Textures,
  wear?: T.Texture,
): T.Material {
  if (type === 'leaves' || type === 'needles' || type === 'trails' || type === 'grass')
    return foliageMaterial(type, u)
  if (type === 'tea' || type === 'wine' || type === 'silkSign')
    return new T.MeshStandardMaterial({
      map: shopSign(type === 'tea' ? '茶' : type === 'wine' ? '酒' : '布'),
      roughness: 0.96,
    })
  if (type === 'hexi')
    return new T.MeshStandardMaterial({ map: paintedBeam(), roughness: 0.55, metalness: 0.055 })
  if (type === 'shadow') {
    const m = new T.MeshBasicMaterial({ transparent: true, depthWrite: false, opacity: 0.52 })
    m.onBeforeCompile = (s) => {
      s.vertexShader =
        'varying vec2 stampUV;\n' +
        s.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
     stampUV = uv;`,
        )
      s.fragmentShader =
        'varying vec2 stampUV;\n' +
        s.fragmentShader.replace(
          '#include <color_fragment>',
          `#include <color_fragment>
     diffuseColor.a*=pow(max(.0,1.-smoothstep(.0,.5,length(stampUV-.5))),1.65);`,
        )
    }
    return m
  }
  const blend =
    type === 'turf' && textures && wear
      ? { albedo: textures.get('earth'), normal: textures.get('earthN'), wear }
      : null
  const layer = relief[type as keyof typeof relief]
  const ceramic = ['tile', 'rim', 'darkRim', 'glaze', 'roll'].includes(type)
  const craft = ornament(type)
  const m = new T.MeshStandardMaterial({
    side: ceramic || type === 'banner' ? T.DoubleSide : T.FrontSide,
    roughness: layer
      ? layer[3]
      : type === 'iron' || type === 'pottery' || type === 'glaze' || type === 'darkRim'
        ? 0.31
        : ceramic
          ? 0.57
          : type === 'lacquer'
            ? 0.44
            : 0.77,
    metalness: type === 'bronze' ? 0.56 : ceramic ? 0.018 : 0,
    flatShading: false,
  })
  if (layer && textures) {
    m.map = textures.get(layer[0])
    m.normalMap = textures.get(layer[0] + 'N')
    m.normalScale.setScalar(layer[4])
  }
  m.name = type
  m.customProgramCacheKey = () => type
  m.onBeforeCompile = (shader) => {
    if (blend) {
      shader.uniforms.wearMap = { value: blend.wear }
      shader.uniforms.soilMap = { value: blend.albedo }
      shader.uniforms.soilNormal = { value: blend.normal }
    }
    shader.uniforms.uNight = u.night
    shader.uniforms.elapsed = u.seconds
    shader.uniforms.wet = u.wet
    shader.uniforms.uSun = u.sun
    const head = `varying vec3 vPlace; varying vec2 pat; varying float stain; varying float part; varying vec2 wallUV; uniform float elapsed;`
    shader.vertexShader =
      head +
      '\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
    #include <begin_vertex>
    vec3 span=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
    vec3 center=instanceMatrix[3].xyz;
    stain=fract(dot(center,vec3(.0512,.746,.061)));
    ${
      type === 'banner'
        ? `float f=pow(clamp(.5+position.x,.0,1.),1.3);
     transformed.z+=f*(sin(elapsed*2.6+center.x*.52+position.y*.8-position.x*6.)*.97+sin(position.x*11.-elapsed*5.2)*.33);
     transformed.y+=f*(.058*sin(position.x*4.+center.y+elapsed*2.36)-.058);`
        : ''
    }
    vPlace=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
    vec3 local=position*span;
    vec3 face=abs(normal);
    part=face.y;
    pat=uv;
    wallUV=face.y>.72?vPlace.xz:vec2(face.x>face.z?vPlace.z:vPlace.x,vPlace.y);
    ${ceramic ? `pat=uv*vec2(span.x,length(vec2(.5*span.z,span.y)));` : ''}
    ${type === 'plank' ? 'pat=local.zx;' : type === 'dust' ? 'pat=local.xz;' : ''}
    #ifdef USE_MAP
     vec2 proj=face.y>.72 ? local.xz : face.x>face.z ? local.zy : local.xy;
     if(span.y<max(span.x,span.z) && face.y<.72) proj=proj.yx;
     if(face.y>.72)proj=span.x>span.z?proj.yx:proj.xy;
     ${
       type === 'bark'
         ? `proj=vec2(uv.x*span.x*3.14,uv.y*span.y);`
         : ['dust', 'turf', 'rammed'].includes(type)
           ? 'proj=wallUV;'
           : 'proj+=stain*7.31;'
     }
     vMapUv=proj/${(layer?.[2] ?? 1).toFixed(3)};
     vNormalMapUv=vMapUv;
    #endif
   `,
      )
    const shaderHead = `
   ${head}
   ${blend ? 'uniform sampler2D wearMap,soilMap,soilNormal;' : ''}
   uniform float uNight,wet;
   uniform vec3 uSun;
   float seam(float v,float size){float aa=max(.0001,fwidth(v));return (1.-smoothstep(size,size+aa,abs(fract(v-.5)-.5)))*(1.-smoothstep(.21,.75,aa));}
   float hash(vec2 p){vec3 d=fract(p.xyx*.1031);d+=dot(d,d.zyx+31.32);return fract((d.x+d.y)*d.z);}
   float noise2d(vec2 p){vec2 a=floor(p),b=fract(p);b=b*b*(3.-2.*b);return mix(mix(hash(a),hash(a+vec2(1.,0.)),b.x),mix(hash(a+vec2(0.,1.)),hash(a+1.),b.x),b.y);}
  `
    shader.fragmentShader =
      shaderHead +
      '\n' +
      shader.fragmentShader
        .replace(
          '#include <map_fragment>',
          `
    float scan=1.,reliefHeight=0.,shade=1.,glazedRim=0.;
    #ifdef USE_MAP
     vec3 sampleColor=texture2D(map,vMapUv).rgb;
     scan=dot(sampleColor,vec3(.299,.587,.114))/${(layer?.[1] ?? 1).toFixed(3)};
     float strength=${({ clay: '.49', timber: '.63', rammed: '.53', turf: '.96' } as Partial<Record<Finish, string>>)[type] ?? '.81'};
     vec3 tint=sampleColor/max(.01,dot(sampleColor,vec3(.299,.587,.114)));
     diffuseColor.rgb*=mix(1.,clamp(scan,.08,3.7),strength)*mix(vec3(1.),tint,${type === 'turf' ? '.42' : '.14'});
    #endif
    ${
      blend
        ? `
     vec2 here=vPlace.xz;
     float warp=noise2d(here*.54)+.69*noise2d(here*.136)+.49*noise2d(here*2.91)-1.09;
     float worn=texture2D(wearMap,.5+(here+vec2(warp,-warp)*1.11)/1024.).r;
     float footfall=smoothstep(.025,.92,worn+warp*.47)*smoothstep(.0,.31,worn);
     footfall*=1.-smoothstep(.06,.84,vPlace.y);
     float grit=clamp(dot(texture2D(soilMap,vMapUv*1.08).rgb,vec3(.30,.58,.12))/.272,.12,2.76);
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(2.85,1.79,1.29)*(.28+.72*grit),footfall);
     diffuseColor.rgb*=.87+.23*noise2d(vPlace.xz*.027);
    `
        : ''
    }
    ${craft}
    diffuseColor.rgb*=shade;
    ${
      ['dust', 'slab', 'stone', 'songBrick', 'turf'].includes(type)
        ? `
     float weather=noise2d(vPlace.xz*.13+7.)*.5+.5*noise2d(vPlace.xz*.043);
     diffuseColor.rgb*=mix(vec3(.49,.42,.34),vec3(1.47,1.43,1.24),weather);
     diffuseColor.rgb*=mix(1.,.73,.6*wet+wet*weather);
    `
        : ''
    }
    ${
      type === 'lattice'
        ? `
     vec2 gate=vec2(pat.x*3.4,pat.y*21.12);
     float edge=seam(gate.x, .046);
     float a=seam(gate.x*.5+gate.y*.866,.043);
     float b=seam(gate.x*.5-gate.y*.866,.043);
     float lattice=max(max(edge,a),b);
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.23,.049,.023),lattice);`
        : ''
    }
    ${
      type === 'window'
        ? `
     float lattice=max(seam(pat.x*7.,.043),seam(pat.y*5.,.051));
     lattice=max(lattice,seam(pat.x*3.5+pat.y*2.5,.022)*.75);
     diffuseColor.rgb*=1.-.8*lattice;`
        : ''
    }
    ${type === 'lantern' ? `float ribs=seam(pat.y*14.,.035);diffuseColor.rgb*=1.-.35*ribs;` : ''}
    ${
      type === 'banner'
        ? `float edge=min(min(pat.x,1.-pat.x),min(pat.y,1.-pat.y));
      float band=1.-smoothstep(.006,.013,abs(edge-.05));
      diffuseColor.rgb*=.85+.15*sin(34.*pat.x+sin(pat.y*9.)+elapsed);`
        : ''
    }
   `,
        )
        .replace(
          '#include <color_fragment>',
          `
    #include <color_fragment>
    diffuseColor.rgb*=.96+.075*stain;
    ${type === 'rim' || type === 'darkRim' ? 'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.032,.113,.071)*shade,glazedRim);' : ''}
    ${type === 'lacquer' ? 'diffuseColor.rgb*=.93+.096*noise2d(wallUV*vec2(30.,1.5));' : ''}
    ${type === 'banner' ? 'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.87,.5,.125),band);' : ''}
    ${
      ['brick', 'rammed', 'clay', 'timber'].includes(type)
        ? `
      float grime=1.-smoothstep(.0,1.22,vPlace.y);
      diffuseColor.rgb*=mix(vec3(1.),vec3(.375,.356,.247),grime);
      diffuseColor.rgb*=.81+.32*noise2d(vPlace.xy*.32+vPlace.z*.23);
    `
        : ''
    }
   `,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `
    #include <roughnessmap_fragment>
    roughnessFactor-=.205*glazedRim;
    roughnessFactor=clamp(roughnessFactor+.17*(1.-scan)-wet*${type === 'tile' ? '.24' : type === 'stone' || type === 'slab' ? '.46' : '.12'},.18,1.);
   `,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
    ${
      blend
        ? `
      vec3 grassy=texture2D(normalMap,vNormalMapUv).xyz*2.-1.;
      vec3 trodden=texture2D(soilNormal,vNormalMapUv*1.08).xyz*2.-1.;
      vec3 mixedNormal=mix(grassy,trodden*vec3(.7,.7,1.),footfall);
      mixedNormal.xy*=normalScale;
      normal=normalize(tbn*mixedNormal);
    `
        : '#include <normal_fragment_maps>'
    }
    ${
      craft && type !== 'rock'
        ? `
    vec3 dX=dFdx(-vViewPosition),dY=dFdy(-vViewPosition);
    vec3 ex=cross(dY,normal),ey=cross(normal,dX);
    float det=dot(dX,ex);
    vec3 gradient=sign(det)*(dFdx(reliefHeight)*ex+dFdy(reliefHeight)*ey);
    normal=normalize(max(abs(det),1.e-10)*normal-gradient);
    `
        : ''
    }
   `,
        )
        .replace(
          '#include <opaque_fragment>',
          `
    ${
      ceramic || type === 'bronze' || type === 'lacquer' || type === 'iron'
        ? `
      // A low-frequency sky reflection for burnished surfaces in the shade.
      vec3 refl=reflect(-normalize(vViewPosition),normal);
      float sky=clamp(inverseTransformDirection(refl,viewMatrix).y*.69+.31,.0,1.);
      float fresnel=pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),4.);
      float sheen=${type === 'lacquer' ? '.22' : type === 'tile' || type === 'rim' ? '.14+.43*glazedRim' : type === 'roll' ? '.23' : '.52'};
      outgoingLight+=mix(vec3(.115,.085,.05),vec3(.54,.67,.81),sky)*
       (.024+.155*fresnel)*sheen*(1.-.88*uNight);
    `
        : ''
    }
    ${type === 'lantern' ? 'outgoingLight+=vec3(1.,.203,.015)*(.23+uNight*4.8)*(1.-.45*ribs);' : ''}
    ${type === 'window' || type === 'lattice' ? 'outgoingLight+=vec3(1.,.39,.068)*(.008+uNight*(.015+step(.34,stain)*1.06))*(1.-.96*lattice);' : ''}
    #include <opaque_fragment>`,
        )
        .replace(
          '#include <fog_fragment>',
          `
     #ifdef USE_FOG
     float zeta=max(vFogDepth-6.,0.)*fogDensity;
     float distanceFog=1.-exp(-zeta*zeta*(.26+.66*smoothstep(.3,1.46,zeta)));
     vec3 haze=mix(fogColor*vec3(.49,.58,.71),fogColor,smoothstep(.51,1.74,zeta));
     gl_FragColor.rgb=mix(gl_FragColor.rgb,haze,distanceFog);
     #endif
    `,
        )
  }
  return m
}
