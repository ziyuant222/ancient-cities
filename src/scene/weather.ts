import * as T from 'three'
import { summerSky, cloudLayer, cloudLight } from './tang/clouds'
import type { City } from '../types'
import type { Season, Textures, Uniforms } from './surfaces'

const skies: Record<Season, [number, number]> = {
  afternoon: [0.599, 0.355],
  sun: [0.6, 0.634],
  dusk: [0.566, 0.17],
  overcast: [0.581, 0.39],
}
type Weather = {
  sky: Season
  bearing: number
  sun: string
  power: number
  bounce: number
  white: string
  mist: string
  wet: number
  haze: number
  exposure: number
}
export const weather: Record<City['theme'], Weather> = {
  tang: {
    sky: 'afternoon',
    bearing: -128,
    sun: '#ffcf98',
    power: 5.81,
    bounce: 1.58,
    white: '#a9c5e6',
    mist: '#ecd6c4',
    wet: 0,
    haze: 0.00233,
    exposure: 1.16,
  },
  song: {
    sky: 'dusk',
    bearing: -94,
    sun: '#ffbc76',
    power: 4.16,
    bounce: 1.47,
    white: '#b0c4e0',
    mist: '#eac6ae',
    wet: 0.1,
    haze: 0.00249,
    exposure: 1.28,
  },
  lake: {
    sky: 'overcast',
    bearing: 15,
    sun: '#ffe5bd',
    power: 2.69,
    bounce: 2.36,
    white: '#c4d3e1',
    mist: '#c9d9da',
    wet: 0.89,
    haze: 0.00311,
    exposure: 1.04,
  },
  capital: {
    sky: 'sun',
    bearing: -83,
    sun: '#ffdfad',
    power: 4.86,
    bounce: 1.76,
    white: '#bbd4f3',
    mist: '#e6dfd5',
    wet: 0,
    haze: 0.00234,
    exposure: 1.08,
  },
}
export class Atmosphere {
  mesh: T.Mesh<T.SphereGeometry, T.ShaderMaterial>
  state = weather.tang
  private angle = 0
  constructor(
    private u: Uniforms,
    private textures: Textures,
  ) {
    const mat = new T.ShaderMaterial({
      uniforms: {
        sun: u.sun,
        sky: { value: null },
        skyShift: { value: 0.6 },
        plain: u.plain,
        moving: u.seconds,
        cloudField: { value: summerSky() },
        moon: { value: textures.get('moon') },
        night: u.night,
        fogTint: u.mist,
        wet: u.wet,
      },
      depthWrite: false,
      side: T.BackSide,
      vertexShader: `varying vec3 ray;void main(){ray=position;vec4 clip=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);gl_Position=clip.xyww;}`,
      fragmentShader: `
       varying vec3 ray; uniform vec3 sun,fogTint;uniform sampler2D sky,moon;uniform float skyShift,night,wet;
       uniform float moving;
       ${cloudLayer}
       ${cloudLight}
       void main(){
        vec3 d=normalize(ray);
        float h=asin(clamp(d.y,-1.,1.))*.31830989;
        float x=(atan(d.x,d.z)-atan(sun.x,sun.z))*.15915494;
        vec2 uv=vec2(x+skyShift,.5+max(.0005,h));
        vec2 dx=dFdx(uv),dy=dFdy(uv);
        dx.x-=round(dx.x);dy.x-=round(dy.x);
        vec3 c=textureGrad(sky,uv,dx,dy).rgb;
        vec3 n=textureGrad(moon,vec2(x+.598,.5+max(.0005,h)),dx,dy).rgb;
        float alignment=max(.0,dot(d,sun));
        c=mix(c*vec3(1.27,1.22,1.17),n*.46,night);
        c=mix(fogTint,c,.16+.84*smoothstep(-.015,.163,d.y));
        c=scatteredSky(c,cameraPosition,d,sun,moving,night);
        vec3 halo=mix(vec3(1.,.754,.4),vec3(.19,.26,.33),night);
        c+=halo*(.45*pow(alignment,24.)+1.72*pow(alignment,274.)+5.6*smoothstep(.99993,.999976,alignment))*(1.-.92*wet);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
       }`,
    })
    this.mesh = new T.Mesh(new T.SphereGeometry(2950, 28, 18), mat)
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = 200
  }
  set(theme: City['theme']) {
    this.u.plain.value = theme === 'tang' ? 1 : 0
    // At a rider's near plane, the furthest Qinling peaks can quantize to
    // the last depth value. Establish the sky first, before distant geometry.
    this.mesh.renderOrder = theme === 'tang' ? -100 : 200
    this.state = weather[theme]
    this.mesh.material.uniforms.sky.value = this.textures.get(this.state.sky)
    this.mesh.material.uniforms.skyShift.value = skies[this.state.sky][0]
    this.angle = (this.state.bearing * Math.PI) / 180
    this.u.wet.value = this.state.wet
  }
  light(sun: T.DirectionalLight, hemi: T.HemisphereLight, fog: T.FogExp2) {
    const p = this.state,
      k = this.u.night.value
    const h = T.MathUtils.lerp(skies[p.sky][1], 0.88, k)
    this.u.sun.value
      .set(Math.sin(this.angle) * Math.cos(h), h, Math.cos(this.angle) * Math.cos(h))
      .normalize()
    hemi.color.set(p.white).lerp(new T.Color('#96bdf9'), k)
    hemi.groundColor.set('#d8b593').lerp(new T.Color('#947966'), k)
    hemi.intensity = p.bounce * (1 - k) + 0.326 * k
    sun.color.set(p.sun).lerp(new T.Color('#9ec7ff'), k)
    sun.intensity = p.power * (1 - k) + 0.468 * k
    fog.color.set(p.mist).multiplyScalar(0.89).lerp(new T.Color('#334769'), k)
    this.u.mist.value.copy(fog.color)
    this.u.ambient.value = p.exposure * (1 - k) + 1.31 * k
  }
}
