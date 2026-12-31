import * as T from 'three'
import type { Pen } from '../pen'
import type { Point } from '../../types'
import type { Ground } from '../plan'
import { abscissa, cut, hasTrench } from './gutters'
import { interval } from './relief'
import { water } from '../horizon'
import { countryside } from './plains'

// These are material bands within the recorded roadway, not extra roadways.
// A loose shoulder surrounds a quieter, compacted centre; all dimensions are metres.
export function roadBands(e: Pick<Ground['segments'][number], 'a' | 'b' | 'w' | 'kind'>) {
  if (e.kind !== 'road' && e.kind !== 'avenue') return []
  const direction = Math.abs(e.b[0] - e.a[0]) > Math.abs(e.b[1] - e.a[1]) ? 255 : 125
  return [
    { width: e.w + 4, packed: 156 },
    { width: e.w, packed: 217 },
    { width: e.w - Math.min(4, e.w * 0.22), packed: 254 },
  ].map((band) => ({ ...band, direction, a: e.a, b: e.b }))
}

// R = beaten ground, G = local shade, B = directional track bed.
// This map contains only large shapes. Fine grains and wheel ruts live in
// metre coordinates, so their apparent size does not change with the city.
export function surfaceAtlas(p: Pen) {
  if (!p.textures || typeof document === 'undefined') return
  const c = document.createElement('canvas')
  c.width = c.height = 3072
  const g = c.getContext('2d')!
  g.fillStyle = '#050000'
  g.fillRect(0, 0, c.width, c.height)
  g.translate(c.width / 2, c.height / 2)
  g.scale(c.width / 12000, c.height / 12000)
  for (const {
    rect: [x, z, w, d],
    kind,
  } of p.ground.plan.zones) {
    g.fillStyle = {
      ward: '#4b0000',
      house: '#840000',
      court: '#740000',
      plaza: '#d80000',
      park: '#130000',
      forest: '#050000',
      garden: '#210000',
      bazaar: '#9d0000',
    }[kind]
    g.fillRect(x, z, w, d)
  }
  // Draw all shoulders before any centres so a junction does not acquire a
  // transverse stripe from the shoulder of the last road in the data file.
  for (let layer = 0; layer < 3; layer++)
    for (const e of p.ground.segments) {
      const band = roadBands(e)[layer]
      if (!band) continue
      g.beginPath()
      g.moveTo(...band.a)
      g.lineTo(...band.b)
      g.lineWidth = band.width
      g.strokeStyle = `rgb(${band.packed},0,${band.direction})`
      g.stroke()
    }
  for (const e of p.ground.segments) {
    if (e.kind !== 'wall') continue
    g.beginPath()
    g.moveTo(...e.a)
    g.lineTo(...e.b)
    g.lineWidth = e.w + 12
    g.strokeStyle = '#8c7200'
    g.stroke()
  }
  g.fillStyle = '#e20000'
  for (const f of p.city.sites) {
    if (f.kind === 'palace') g.fillRect(f.at[0] - 122, f.at[1] - 48, 244, 240)
    if (f.kind === 'brick') g.fillRect(f.at[0] - 38, f.at[1] - 39, 76, 124)
  }
  return g
}

const code = `
 ${countryside}
 uniform vec3 mistTone;
 uniform float darkness,drains;
 uniform sampler2D maskField, sand, sandNormal,grass,grassNormal,loose,looseN,verge,vergeN;
 varying vec3 land;
 float hash21(vec2 p){
   vec3 p3=fract(p.xyx*vec3(.1031,.1030,.0973));
   p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);
 }
 float value2(vec2 p){
  vec2 i=floor(p),f=fract(p);f*=f*(3.-2.*f);
  return mix(mix(hash21(i),hash21(i+vec2(1,0)),f.x),mix(hash21(i+vec2(0,1)),hash21(i+1.),f.x),f.y);
 }
 float tracks(vec2 p,float sweep,float phase){
    float meander=.23*sin(p.y*.073+phase)+.053*sin(.203*p.y+sweep);
    float wheel=abs(abs(p.x+sweep+meander)-.65);
    float band=1.-smoothstep(.019,.083,wheel);
    float rim=1.-smoothstep(.056,.145,wheel);
    float alpha=1.-smoothstep(.019,.108,fwidth(p.x));
    return (band+.39*rim)*alpha;
 }
 float motionMarks(vec2 p,float mud,float jitter){
    float x=mod(p.x+6.85,13.7)-6.85;
    vec2 road=vec2(x+jitter*.069,p.y);
    float a=tracks(road,.29,1.49);
    float b=tracks(road,-2.61+.21*sin(p.y*.173),1.02);
    float c=tracks(road,3.06,.87);
    float d=tracks(road,.39+1.26*sin(.038*p.y),2.4);
    return max((max(a,c*.746)+b*.834)*(.36+.65*mud),d*.48);
 }
`
function loam(p: Pen, mask: T.Texture) {
  const mat = new T.MeshStandardMaterial({ roughness: 0.905, metalness: 0 })
  const tex = p.textures!
  const maps = {
    maskField: mask,
    sand: tex.get('earth'),
    sandNormal: tex.get('earthN'),
    grass: tex.get('turf'),
    grassNormal: tex.get('turfN'),
    loose: tex.get('dust'),
    looseN: tex.get('dustN'),
    verge: tex.get('track'),
    vergeN: tex.get('trackN'),
  }
  mat.onBeforeCompile = (s) => {
    s.uniforms.drains = { value: Number(hasTrench(p)) }
    s.uniforms.darkness = p.uniforms.night
    s.uniforms.mistTone = p.uniforms.mist
    for (const [k, v] of Object.entries(maps)) s.uniforms[k] = { value: v }
    s.vertexShader =
      'varying vec3 land;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nland=position;')
    s.fragmentShader =
      code +
      s.fragmentShader
        .replace(
          '#include <map_fragment>',
          `
     vec2 xy=land.xz;
     float range=length(cameraPosition-land);
     float detail=1.-smoothstep(15.,120.,range);
     mat2 rot=mat2(.8,-.6,.6,.8);
     vec2 sUV=xy*.286;
     vec2 tUV=rot*sUV*.464;
     vec2 gUV=xy*.19;
     float grain=texture2D(sand,sUV).r/.251;
     float grain2=texture2D(sand,tUV).g/.167;
     float sod=texture2D(grass,gUV).g;
     float mottled=value2(xy*.087)*.58+value2(xy*.51)*.27+.15*value2(xy*3.9);
     float patches=.58*value2(xy*.0051)+.42*value2(xy*.014);
     vec2 w=vec2(mottled-.5,patches-.5);
     vec3 m=texture2D(maskField,.5+(xy+3.3*w)/12000.).rgb;
     float ratio=smoothstep(.25,.71,m.r+.39*(mottled-.5)+.3*(patches-.48));
     float axial=drains*(1.-smoothstep(63.3,64.2,abs(xy.x)+w.x*.55))*step(431.,xy.y)*step(xy.y,5636.);
     vec2 market=vec2(abs(xy.x)-3110.,xy.y-1014.);
     float inMarket=(1.-smoothstep(462.,465.,abs(market.x)))*(1.-smoothstep(514.,517.,abs(market.y)));
     float crossX=abs(abs(market.x)-155.);
     float crossZ=min(abs(market.y+170.),abs(market.y-162.));
     float mainMarket=inMarket*(1.-smoothstep(7.7,8.35,min(crossX,crossZ)+w.y));
     ratio=max(ratio,max(mainMarket,axial));
     vec2 dustUV=xy*.487+w*.084;
     vec2 edgeUV=rot*xy*.492+w*.134;
     vec3 crushed=texture2D(loose,dustUV).rgb;
     vec3 edge=texture2D(verge,edgeUV).rgb;
     vec3 s0=texture2D(sand,sUV).rgb;
     float scatter=smoothstep(.42,.85,mottled+.36*(patches-.5));
     float wallEdge=1.-smoothstep(1.3,5.8,abs(min(crossX,crossZ)-7.7));
     float damper=smoothstep(.39,.85,value2(xy*.047)+.19*(mottled-.5));
     vec3 packed=s0*vec3(.848,.876,.899) + crushed*vec3(.324,.37,.38);
     float trodden=smoothstep(.87,.986,m.r);
     vec3 soil=mix(packed,crushed*vec3(2.06,1.98,1.77),.34+.496*damper);
     soil*=.834+mix(.746,.31,trodden)*(mottled-.51)+mix(.417,.17,trodden)*(patches-.48);
     soil=mix(soil,packed*vec3(1.19,1.16,1.09),trodden*.23);
     soil*=clamp(.711+.24*min(2.,grain2),.54,1.26);
     float debris=clamp(.036+.331*scatter+.228*wallEdge*inMarket+.082*m.g,0.,.57);
     soil=mix(soil,edge*vec3(1.11,.928,.737),debris);
     vec3 greens=mix(vec3(.033,.057,.021),vec3(.186,.178,.057),patches);
     greens*=(.374+min(sod*3.74,1.46))*(.51+mottled);
     vec2 parallel=vec2(xy.x+sign(-xy.x)*2955.,xy.y);
     vec2 coords=mix(xy,parallel,step(.5,inMarket));
     float ns=motionMarks(coords,scatter,grain-.92);
     float ew=motionMarks(vec2(xy.y-844.,xy.x),1.-scatter,grain2-.82);
     float axialNS=step(.21,m.b)*(1.-smoothstep(.61,.864,m.b));
     float axialEW=smoothstep(.61,.864,m.b);
     float rut=max(ns*max(axialNS,inMarket*(1.-smoothstep(5.3,8.,crossX))),ew*max(axialEW,inMarket*(1.-smoothstep(5.2,8.,crossZ))));
     float scar=.26+.74*value2(xy*vec2(1.06,.186));
     // Broken stretches of wheel wear rather than a full-width, repeating grid.
     float passage=smoothstep(.29,.64,value2(xy*vec2(.033,.009)));
     rut*=.428*(.141+.859*scar)*(.27+.73*passage);
     float grassEdge=inMarket*smoothstep(7.2,8.76,min(crossX,crossZ))*(1.-smoothstep(9.15,9.8,min(crossX,crossZ)));
     vec3 groundTint=mix(greens,soil,ratio);
     groundTint*=1.-rut-.449*grassEdge-.372*damper*wallEdge*inMarket;
     float outerShadow=m.g*(.61+.38*smoothstep(55.,174.,range));
     groundTint*=1.-outerShadow*(1.-.676*darkness);
     float micro=texture2D(sand,sUV*3.83).r;
     groundTint*=1.+clamp(micro-.396,-.32,.42)*detail*1.42;
     float ditch=abs(abs(xy.x)-65.);
     float fringe=drains*smoothstep(484.,498.,xy.y)*(1.-smoothstep(5407.,5421.,xy.y));
     float wetEdge=(1.-smoothstep(.36,1.677,ditch+w.x*.371))*fringe;
     vec3 bank=mix(groundTint,crushed*vec3(.656,.674,.458),wetEdge*.865);
     diffuseColor.rgb=bank*(1.-.57*wetEdge);
    `,
        )
        .replace(
          '#include <fog_fragment>',
          `
     #include <fog_fragment>
     float outer=outsideWall(land.xz)*smoothstep(22.,476.,cameraPosition.y);
     if(outer>0.) gl_FragColor.rgb=mix(gl_FragColor.rgb,valley(land,mistTone,darkness),outer);
    `,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
     vec3 earthN=texture2D(sandNormal,sUV).xyz*2.-1.;
     vec3 soilN=texture2D(grassNormal,gUV).xyz*2.-1.;
     vec3 clods=texture2D(looseN,dustUV).xyz*2.-1.;
     vec3 vergeNormal=texture2D(vergeN,edgeUV).xyz*2.-1.;
     vec3 dirt=mix(earthN,clods,.49+.24*damper);
     dirt.xy+=vec2(.8*vergeNormal.x-.6*vergeNormal.y,.8*vergeNormal.y+.6*vergeNormal.x)*debris;
     vec3 mixN=mix(soilN,dirt,ratio);
     vec2 dts=vec2(dFdx(rut),dFdy(rut));
     vec3 lifted=(viewMatrix*vec4(mixN.x,0.,-mixN.y,0.)).xyz;
     normal=normalize(normal+lifted*(.49+1.34*detail)+vec3(dts*1.772,0.));
    `,
        )
  }
  mat.customProgramCacheKey = () => 'tang-loess-5'
  return mat
}
export function layEarth(p: Pen, g: CanvasRenderingContext2D | undefined) {
  if (!g) return
  const mask = new T.CanvasTexture(g.canvas)
  mask.flipY = false
  mask.anisotropy = 4
  const shader = loam(p, mask),
    parts: T.BufferGeometry[] = []
  // Split the surface so that near-ground views discard whole regions.
  const size = 1200,
    n = size / interval
  for (let z = -6000; z < 6000; z += size)
    for (let x = -6000; x < 6000; x += size) {
      const xs = abscissa(p, x, z, size, n)
      const profile = xs.length > n + 1
      const geo = new T.PlaneGeometry(size, size, xs.length - 1, n)
      geo.rotateX(-Math.PI / 2)
      geo.translate(x + size / 2, 0, z + size / 2)
      const attr = geo.getAttribute('position')
      for (let i = 0; i < attr.count; i++) {
        const X = xs[i % xs.length],
          Z = attr.getZ(i)
        attr.setXYZ(i, X, p.ground.elevation(X, Z) + 0.065 - (profile ? cut(X, Z) : 0), Z)
      }
      geo.computeVertexNormals()
      const mesh = new T.Mesh(geo, shader)
      mesh.receiveShadow = true
      p.group.add(mesh)
      parts.push(geo)
    }
  p.extensions.push({
    dispose() {
      for (const geo of parts) geo.dispose()
      shader.dispose()
      mask.dispose()
      g.canvas.width = 1
      g.canvas.height = 1
    },
  })
  lakes(p)
}

// A common plane across the twelve-kilometre map would send the wrong
// bridge or bank into the reflection. Treat each basin separately, sampling
// the ground at the edge of the long canals to follow their gentle fall.
function lakes(p: Pen) {
  const low = typeof innerWidth !== 'undefined' && innerWidth < 740
  const basins = new Map<number, Point[][]>()
  const add = (height: number, l: Point[]) => {
    if (!basins.has(height)) basins.set(height, [])
    basins.get(height)!.push(l)
  }
  for (const l of [...p.ground.plan.lakes, ...p.ground.ponds]) {
    const x = l.reduce((k, d) => k + d[0], 0) / l.length,
      z = l.reduce((k, d) => k + d[1], 0) / l.length
    add(p.ground.elevation(x, z), l)
  }
  for (const { a, dx, dz, length, w } of p.ground.streams) {
    const u = (w * 0.5 * dz) / length,
      v = (-w * 0.5 * dx) / length
    const n = Math.ceil(length / 8)
    const height = p.ground.elevation(a[0] + dx * 0.5, a[1] + dz * 0.5)
    for (let i = 0; i < n; i++)
      add(
        height,
        [i / n, (i + 1) / n, (i + 1) / n, i / n].map((s, j) => [
          a[0] + dx * s + (j < 2 ? u : -u),
          a[1] + dz * s + (j < 2 ? v : -v),
        ]),
      )
  }
  for (const [height, polygons] of basins) {
    const m = water(p, low, { height, polygons })
    if (!m) continue
    p.group.add(m)
    p.extensions.push({
      dispose() {
        m.dispose()
        m.geometry.dispose()
      },
    })
  }
}
