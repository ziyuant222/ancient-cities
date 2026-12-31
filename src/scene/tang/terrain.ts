import * as T from 'three'
import type { Pen } from '../pen'
import type { Point, Zone } from '../../types'
import type { Ground } from '../plan'
import { abscissa, cut, hasTrench } from './gutters'
import { interval } from './relief'
import { water } from '../horizon'
import { countryside } from './plains'
import { groundCover, groundCoverGLSL } from './groundCover'

// These are material bands within the recorded roadway, not extra roadways.
// A loose shoulder surrounds a quieter, compacted centre; all dimensions are metres.
export function roadBands(e: Pick<Ground['segments'][number], 'a' | 'b' | 'w' | 'kind'>) {
  if (e.kind !== 'road' && e.kind !== 'avenue') return []
  const direction = Math.abs(e.b[0] - e.a[0]) > Math.abs(e.b[1] - e.a[1]) ? 255 : 125
  return [
    { width: e.w + 4, packed: 156 },
    { width: e.w, packed: 217 },
    { width: e.w - Math.min(18, e.w * 0.24), packed: 254 },
  ].map((band) => ({ ...band, direction, a: e.a, b: e.b }))
}

// Typological dressing, not measured land cover. Ordinary working yards should
// not read as lawns; explicitly planted parks/gardens retain their own ground.
export function zoneSoil(kind: Zone['kind']) {
  return (
    {
      ward: 156,
      house: 174,
      court: 170,
      plaza: 216,
      park: 19,
      forest: 5,
      garden: 33,
      bazaar: 174,
    }[kind] / 255
  )
}

function paintRoadBands(p: Pen, g: CanvasRenderingContext2D) {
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
}

// Wall strokes have no knowledge of gate openings, and a tree's footprint may
// reach into a road. Restore recorded road cover after all those stamps without
// erasing the shadow channel. This also restores ruts through the actual gates.
export function sealRoadMask(p: Pen, g: CanvasRenderingContext2D) {
  const mode = g.globalCompositeOperation
  g.globalCompositeOperation = 'lighten'
  paintRoadBands(p, g)
  g.globalCompositeOperation = mode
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
    g.fillStyle = `rgb(${Math.round(zoneSoil(kind) * 255)},0,0)`
    g.fillRect(x, z, w, d)
  }
  // Draw all shoulders before any centres so a junction does not acquire a
  // transverse stripe from the shoulder of the last road in the data file.
  paintRoadBands(p, g)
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
 ${groundCoverGLSL}
 uniform vec3 mistTone;
 uniform vec3 groundWindow;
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
 // A cell owns one irregular cart path, not a repeated road marking. The
 // seed changes both lateral position and longitudinal breaks for every path.
 // Widths include the loosened lip of a rut, not just the wheel contact patch.
 float wheelWear(vec2 p){
    float cell=floor(p.x/9.7);
    float seed=hash21(vec2(cell,17.));
    float drift=(value2(vec2(p.y*.045,cell+13.))-.5)*1.15;
    float across=p.x-(cell+.5)*9.7-(seed-.5)*3.8-drift;
    float wheel=abs(abs(across)-.65);
    float pixel=fwidth(p.x);
    float lip=1.-smoothstep(.12,.42+pixel*.65,wheel);
    float use=smoothstep(.30,.72,value2(vec2(p.y*.095+seed*29.,cell+61.)));
    float visible=1.-smoothstep(.45,1.8,pixel);
    float scuff=(1.-smoothstep(.8,1.8,abs(across)))*.16;
    return (lip*.84+scuff)*use*visible;
 }
`
export function terrainMaterial(p: Pen, mask: T.Texture, window: T.Vector3, close = false) {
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
    s.uniforms.groundWindow = { value: window }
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
     vec2 edgeDistance=abs(xy-groundWindow.xy);
     if(groundWindow.z>0.) {
       ${close ? 'if(max(edgeDistance.x,edgeDistance.y)>groundWindow.z)discard;' : 'if(max(edgeDistance.x,edgeDistance.y)<groundWindow.z)discard;'}
     }
     float detail=1.-smoothstep(28.,160.,range);
     mat2 rot=mat2(.8,-.6,.6,.8);
     vec2 warp=vec2(value2(xy*.19),value2(xy*.19+vec2(37.,19.)))-.5;
     vec2 sUV=(xy+warp*.19)*.34;
     vec2 gUV=(xy+warp*.11)*.53;
     vec2 dustUV=rot*(xy+warp*.17)*.47;
     vec2 edgeUV=rot*xy*.41;
     // Preserve photographed colour and leaf/litter structure. Broad colour
     // clouds cannot substitute for soil and vegetation at human scale.
     vec3 m=texture2D(maskField,.5+xy/12000.).rgb;
     float ratio=groundCoverSoil(xy,m.r);
     float axial=drains*(1.-smoothstep(63.3,64.2,abs(xy.x)))*step(431.,xy.y)*step(xy.y,5636.);
     vec2 market=vec2(abs(xy.x)-3110.,xy.y-1014.);
     float inMarket=(1.-smoothstep(462.,465.,abs(market.x)))*(1.-smoothstep(514.,517.,abs(market.y)));
     float crossX=abs(abs(market.x)-155.);
     float crossZ=min(abs(market.y+170.),abs(market.y-162.));
     float mainMarket=inMarket*(1.-smoothstep(7.7,8.35,min(crossX,crossZ)));
     ratio=max(ratio,max(mainMarket,axial));
     vec3 crushed=texture2D(loose,dustUV).rgb;
     vec3 edge=texture2D(verge,edgeUV).rgb;
     vec3 s0=texture2D(sand,sUV).rgb;
     vec3 turf=texture2D(grass,gUV).rgb;
     float scatter=value2(xy*.37);
     float roadway=smoothstep(.19,.42,m.b);
     // Change the MATERIAL, not the R mask used to exclude grass. Atlas
     // interpolation plus metre-scale perturbation gives soft, broken edges.
     float compaction=roadway*smoothstep(.84,.985,m.r+.025*(value2(xy*.21)-.5));
     vec3 soil=mix(s0*vec3(.94,.99,1.08),crushed*vec3(1.65,1.56,1.37),.18+.16*scatter);
     float debris=(1.-compaction)*(.1+.23*scatter);
     soil=mix(soil,edge*vec3(.87,.89,.83),debris);
     vec3 looseSoil=soil*vec3(1.06,1.01,.94);
     vec3 packedSoil=soil*vec3(.80,.86,.91);
     soil=mix(looseSoil,packedSoil,compaction);
     // Restrained 4–12 m variation survives texture mipmapping. No city-wide
     // brown clouds: the photographed grain remains the close-view detail.
     float meso=.65*value2(xy*.14)+.35*value2(xy*.31+19.);
     soil*=.97+.16*(meso-.5);
     vec3 greens=turf*vec3(.69,.82,.68);
     vec2 parallel=vec2(xy.x+sign(-xy.x)*2955.,xy.y);
     vec2 coords=mix(xy,parallel,step(.5,inMarket));
     float ns=wheelWear(coords);
     float ew=wheelWear(vec2(xy.y-844.,xy.x));
     float axialNS=step(.21,m.b)*(1.-smoothstep(.61,.864,m.b));
     float axialEW=smoothstep(.61,.864,m.b);
     float rut=max(ns*max(axialNS,inMarket*(1.-smoothstep(5.3,8.,crossX))),ew*max(axialEW,inMarket*(1.-smoothstep(5.2,8.,crossZ))));
     rut*=.21*(.4+.6*scatter)*max(compaction,mainMarket);
     vec3 groundTint=mix(greens,soil,ratio);
     groundTint*=1.-rut;
     // Live shadows already cover the foreground. A faint atlas envelope is
     // enough beyond them, rather than painting large dark rectangles into soil.
     groundTint*=1.-m.g*(.12+.17*smoothstep(120.,400.,range))*(1.-.8*darkness);
     float ditch=abs(abs(xy.x)-65.);
     float fringe=drains*smoothstep(484.,498.,xy.y)*(1.-smoothstep(5407.,5421.,xy.y));
     float wetEdge=(1.-smoothstep(.36,1.677,ditch))*fringe;
     vec3 bank=mix(groundTint,crushed*vec3(1.11,1.08,.92),wetEdge*.62);
     diffuseColor.rgb=bank*(1.-.24*wetEdge);
    `,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          '#include <roughnessmap_fragment>\nroughnessFactor=mix(.98,.83,compaction);',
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
      clods.xy=transpose(rot)*clods.xy;
      vergeNormal.xy=transpose(rot)*vergeNormal.xy;
      vec3 dirt=mix(earthN,clods,.18+.16*scatter);
      dirt=mix(dirt,vergeNormal,debris);
      vec3 mixN=mix(soilN,dirt,ratio);
      vec2 dts=vec2(dFdx(rut),dFdy(rut));
      vec3 lifted=(viewMatrix*vec4(mixN.x,0.,mixN.y,0.)).xyz;
      normal=normalize(normal+lifted*(.62+.62*detail)*mix(1.,.56,compaction)+vec3(dts*.64,0.));
    `,
        )
  }
  mat.customProgramCacheKey = () => 'tang-ground-bed-7-' + Number(close)
  return mat
}

// Sub-footstep relief is visual only: even its highest point stays below the
// Ground.height standing plane (elevation + .1). It is not an invented survey.
export function soilDisplacement(x: number, z: number) {
  return (
    0.014 * Math.sin(x * 0.42 + Math.sin(z * 0.29)) * Math.sin(z * 0.58) +
    0.008 * Math.sin(x * 0.87 + z * 0.61)
  )
}

export function fineGroundOffset(
  x: number,
  z: number,
  cx: number,
  cz: number,
  half: number,
  trench: boolean,
) {
  const fade = Math.min(1, Math.max(0, (half - Math.max(Math.abs(x - cx), Math.abs(z - cz))) / 24))
  const ditch = trench ? cut(x, z) : 0
  return -ditch + soilDisplacement(x, z) * fade * (ditch ? 0.1 : 1)
}

export function closeGroundGeometry(p: Pen, cx: number, cz: number, low: boolean) {
  const size = low ? 240 : 320,
    // Both grids stay on the same two-metre world lattice when recentered.
    n = low ? 120 : 160,
    xs = abscissa(p, cx - size / 2, cz - size / 2, size, n),
    trench = hasTrench(p)
  const geo = new T.PlaneGeometry(size, size, xs.length - 1, n)
  geo.rotateX(-Math.PI / 2)
  const position = geo.getAttribute('position')
  for (let i = 0; i < position.count; i++) {
    const x = xs[i % xs.length],
      z = cz + position.getZ(i)
    position.setXYZ(
      i,
      x,
      p.ground.elevation(x, z) + 0.065 + fineGroundOffset(x, z, cx, cz, size / 2, trench),
      z,
    )
  }
  geo.userData.groundColumns = xs.length
  geo.computeVertexNormals()
  return geo
}

// Sample the triangles that are actually rendered. Evaluating the analytic
// ripple at a grass root would still leave a gap between two grid vertices.
export function groundMeshHeight(geometry: T.BufferGeometry, x: number, z: number) {
  const position = geometry.getAttribute('position'),
    columns = geometry.userData.groundColumns
  if (!position || !Number.isInteger(columns) || columns < 2 || !Number.isFinite(x + z)) return
  const rows = position.count / columns,
    last = position.count - columns
  const left = position.getX(0),
    right = position.getX(columns - 1),
    top = position.getZ(0),
    bottom = position.getZ(last)
  if (x < left || x > right || z < top || z > bottom) return
  let lo = 0,
    hi = columns - 1
  while (hi - lo > 1) {
    const mid = (lo + hi) >>> 1
    if (position.getX(mid) > x) hi = mid
    else lo = mid
  }
  const pitch = (bottom - top) / (rows - 1)
  const row = Math.min(rows - 2, Math.floor((z - top) / pitch)),
    a = row * columns + lo
  const u = (x - position.getX(lo)) / (position.getX(hi) - position.getX(lo)),
    v = (z - position.getZ(row * columns)) / pitch
  const A = position.getY(a),
    B = position.getY(a + 1),
    C = position.getY(a + columns),
    D = position.getY(a + columns + 1)
  return u + v <= 1 ? A * (1 - u - v) + B * u + C * v : D * (u + v - 1) + B * (1 - v) + C * (1 - u)
}

export function groundWindowCenter(cx: number, cz: number, x: number, z: number): [number, number] {
  // Do not rebuild on every hover either side of a rounding boundary.
  if (Math.abs(x - cx) <= 18 && Math.abs(z - cz) <= 18) return [cx, cz]
  return [Math.round(x / 20) * 20, Math.round(z / 20) * 20]
}

export function layEarth(p: Pen, g: CanvasRenderingContext2D | undefined) {
  if (!g) return
  sealRoadMask(p, g)
  const mask = new T.CanvasTexture(g.canvas)
  mask.flipY = false
  mask.anisotropy = 4
  const window = new T.Vector3(0, 0, -1)
  const shader = terrainMaterial(p, mask, window),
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
  const low = typeof innerWidth !== 'undefined' && innerWidth < 740
  const closeShader = terrainMaterial(p, mask, window, true)
  const closeMesh = new T.Mesh(new T.BufferGeometry(), closeShader)
  closeMesh.receiveShadow = true
  closeMesh.visible = false
  closeMesh.name = '近地面细分'
  p.group.add(closeMesh)
  let priorX = Infinity,
    priorZ = Infinity
  p.extensions.push({
    update(camera) {
      const { x, y, z } = camera.position
      if (y - p.ground.elevation(x, z) > 105) {
        closeMesh.visible = false
        window.z = -1
        return
      }
      const [X, Z] = groundWindowCenter(priorX, priorZ, x, z)
      if (X !== priorX || Z !== priorZ) {
        closeMesh.geometry.dispose()
        closeMesh.geometry = closeGroundGeometry(p, X, Z, low)
        priorX = X
        priorZ = Z
      }
      window.set(X, Z, (low ? 120 : 160) - 1)
      closeMesh.visible = true
    },
    dispose() {
      closeMesh.geometry.dispose()
      closeShader.dispose()
    },
  })
  groundCover(p, g, (x, z) => {
    if (window.z < 0) return 0
    const y = groundMeshHeight(closeMesh.geometry, x, z)
    return y === undefined ? 0 : y - p.ground.elevation(x, z) - 0.065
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
