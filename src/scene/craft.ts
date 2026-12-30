import type { City } from '../types'
import type { Finish } from './surfaces'

// Inferences about finish and colour live here, away from the surveyed/quoted site facts.
// See docs/materials.md for the evidence, the period selected and the remaining unknowns.
export function cityWall(city: City): Finish {
  return city.theme === 'capital' ? 'brick' : 'rammed'
}
export function wayFinish(city: City, avenue: boolean, causeway: boolean): Finish {
  if (causeway) return 'dust'
  if (avenue && city.theme === 'lake') return 'slab'
  return 'dust'
}
export function covering(city: City, id: string) {
  return id ? city.sites.find((s) => s.id === id)?.roof?.material : undefined
}
export function roofFinish(city: City, id: string, tint: string): Finish {
  const choice = covering(city, id)
  if (!choice || choice === 'grey' || tint !== cityTile(city, id)) return 'tile'
  if (choice === 'greyGreen') return 'rim'
  if (choice === 'blackGreen') return 'darkRim'
  return 'glaze'
}
export function cityTile(city: City, id: string) {
  const choice = covering(city, id)
  if (choice)
    return {
      blue: '#28497a',
      yellow: '#d58a1b',
      green: '#275849',
      blackGreen: '#2d3333',
      greyGreen: '#3b4141',
      grey: '#474847',
    }[choice]
  return city.theme === 'tang' ? '#363b3d' : '#464747'
}
export function paving(city: City, id: string): Finish {
  if (city.id === 'linan' && id === 'deshou') return 'songBrick'
  return 'stone'
}

// Tile caps, butt joints and the mortar bedding use world-sized courses. A floor, a
// wall and a roof never share a photograph of a finished building.
export function ornament(type: Finish) {
  const ceramic = ['tile', 'glaze', 'rim', 'darkRim'].includes(type)
  const flat = ['stone', 'slab', 'laneBrick', 'songBrick', 'brick', 'iron', 'ashlar'].includes(type)
  if (ceramic)
    return `
    vec2 tile=pat*vec2(${type === 'rim' ? '2.85' : '3.92'},4.8);
    float across=abs(fract(tile.x)-.5);
    float cyl=sqrt(max(.0,1.-pow(min(1.,across*4.68),2.)));
    float row=tile.y+step(.23,across)*.28;
    float joint=seam(row,.022);
    float crisp=1.-smoothstep(.21,.71,fwidth(tile.x));
    float tileId=hash(floor(vec2(tile.x,row)));
    reliefHeight=crisp*(.076*cyl-.009*fract(row)-.0035*joint);
    shade=1.+crisp*(.12*cyl-.31*seam(tile.x-.26,.059)-.31*seam(tile.x+.26,.059)-.21*joint);
    shade*=mix(1.,.845+tileId*.25,crisp);
    ${type === 'rim' || type === 'darkRim' ? 'glazedRim=1.-smoothstep(.44,.53,pat.y);' : ''}
    if(part<.16)shade*=.59;
    if(!gl_FrontFacing) shade*=.19;
  `
  if (flat)
    return `
    vec2 panel=${type === 'brick' || type === 'iron' || type === 'ashlar' ? 'wallUV' : 'vPlace.xz'};
    ${
      type === 'laneBrick'
        ? `
      vec2 grid=panel.yx/vec2(.3,.08);
      grid.x+=mod(floor(grid.y),2.)*.5;
    `
        : type === 'songBrick'
          ? `
      vec2 block=floor(panel/.36);
      if(mod(block.x+block.y,2.)<.5)panel=panel.yx;
      vec2 grid=panel/vec2(.36,.06);
    `
          : `
      vec2 grid=panel/${type === 'slab' ? 'vec2(1.24,.57)' : type === 'brick' ? 'vec2(.41,.121)' : type === 'iron' ? 'vec2(.34,.177)' : type === 'ashlar' ? 'vec2(1.44,.415)' : 'vec2(.52,.265)'};
      grid.x+=mod(floor(grid.y),2.)*.5;
    `
    }
    float blockId=hash(floor(grid));
    float joint=max(seam(grid.x,.008),seam(grid.y,.014));
    float fade=1.-smoothstep(.26,.74,max(fwidth(grid.x),fwidth(grid.y)));
    vec2 edge=abs(fract(grid)-.5);
    float bevel=smoothstep(.42,.5,max(edge.x,edge.y));
    shade=(1.-.39*joint)*mix(1.,.77+blockId*.42,fade);
    shade*=.74+.43*noise2d(panel*2.5)+.12*noise2d(panel*46.);
    reliefHeight=fade*(.002*blockId-.0056*bevel);
    ${
      type === 'iron'
        ? `
      float relief=sin(fract(grid.x)*12.566)*cos(fract(grid.y)*6.283);
      reliefHeight+=.004*relief*fade;
      shade*=1.+.146*relief*fade;
    `
        : ''
    }
  `
  if (type === 'rammed')
    return `
    float seamY=wallUV.y*7.7+noise2d(wallUV*.62)*.24;
    float lift=seam(seamY,.026);
    shade=1.-.132*lift+.14*(hash(vec2(0.,floor(seamY)))-.5)*(1.-smoothstep(.24,.79,fwidth(seamY)));
    shade*=.89+.21*noise2d(wallUV*vec2(.81,7.21));
    reliefHeight=-.004*lift;
  `
  if (type === 'plank')
    return `
    float gap=seam(pat.x/.271,.012);
    reliefHeight=-.008*gap;
    shade=(1.-gap*.7)*(.84+.29*hash(vec2(floor(pat.x/.271),0.)));
  `
  if (type === 'dust')
    return `
    float ruts=1.-smoothstep(.034,.095,abs(abs(mod(pat.x+.041*sin(pat.y*.46)+2.43,4.86)-2.43)-.68));
    shade=1.-.093*ruts;
    reliefHeight=-.009*ruts;
  `
  if (type === 'relief')
    return `
    // A shallow, monochrome cloud relief in the central stone carriageway.
    vec2 st=pat*vec2(3.,16.);
    float flutes=abs(abs(st.x-1.5)-1.35);
    float t=st.y*3.+sin(st.x*5.);
    vec2 wave=fract(vec2(st.x+sin(st.y*4.)*.22,st.y))-.5;
    float rings=sin(length(wave)*33.+atan(wave.x,wave.y));
    float central=1.-smoothstep(.04,.2,abs(st.x-1.5-.81*sin(st.y*2.9)));
    float carved=central*(.83+.17*cos(t*7.))+.21*rings;
    reliefHeight=.076*carved+.036*(1.-smoothstep(.04,.082,flutes));
    shade=.95+.061*carved+.039*noise2d(vPlace.xz*11.);
 `
  if (type === 'bronze')
    return `
    shade=.59+.51*noise2d(vPlace.xy*6.+vPlace.z)+.32*noise2d(vPlace.xz*46.);
    reliefHeight=.005*shade;
 `
  if (type === 'linen')
    return `
    float thread=1.-smoothstep(.15,.84,fwidth(wallUV.x)*122.);
    shade=(.91+.14*noise2d(vPlace.xy*52.+vPlace.z*45.))*(.94+.08*noise2d(wallUV*11.));
    shade+=.042*thread*sin(wallUV.x*758.)*cos(wallUV.y*719.);
    reliefHeight=.0053*sin((vPlace.x+vPlace.z)*18.);
 `
  if (type === 'reed')
    return `
    float weave=sin(pat.y*91.)*cos(pat.x*165.);
    shade=.81+.17*weave-.11*seam(pat.y*14.,.038);
    reliefHeight=.003*weave;
 `
  if (type === 'rock')
    return `
    shade=.85+.094*noise2d(wallUV*.7)+.133*noise2d(wallUV*43.);
  `
  return ''
}
