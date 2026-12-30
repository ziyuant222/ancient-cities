import * as T from 'three'
import { randomSource } from '../geometry'

/** A single periodic density field is shared between sky, water reflections
 * and the sunlight reaching the city. No screen-sized weather overlay. */
let sheet: T.DataTexture | undefined
export function summerSky() {
  if (sheet) return sheet
  const rng = randomSource(93478)
  const side = 512
  const signal = new Float32Array(side * side)
  // Coarse layers control openings. Finer ones catch the feathery edges.
  for (let n = 4; n <= 512; n *= 2) {
    const a = Float32Array.from({ length: n * n }, () => rng() - 0.5)
    const weight = 0.454 * (n / 4) ** -0.496
    for (let y = 0; y < side; y++) {
      const v = (y * n) / side,
        j = Math.floor(v),
        d = v - j,
        s = d * d * (3 - 2 * d)
      const k = j * n,
        l = ((j + 1) % n) * n
      for (let x = 0; x < side; x++) {
        const u = (x * n) / side,
          i = Math.floor(u),
          h = (i + 1) % n,
          b = u - i,
          t = b * b * (3 - 2 * b)
        const m = a[k + i] * (1 - t) + a[k + h] * t
        const q = a[l + i] * (1 - t) + a[l + h] * t
        signal[x + y * side] += weight * (m * (1 - s) + q * s)
      }
    }
  }
  const density = Uint8Array.from(signal, (d) =>
    Math.min(255, Math.max(0, Math.round(255 * (0.5 + d)))),
  )
  const tex = new T.DataTexture(density, side, side, T.RedFormat)
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.magFilter = T.LinearFilter
  tex.minFilter = T.LinearMipMapLinearFilter
  tex.generateMipmaps = true
  tex.needsUpdate = true
  sheet = tex
  return tex
}

export const cloudLayer = `
 uniform sampler2D cloudField;
 uniform float plain;
 vec2 layerUV(vec3 eye, vec3 ray, float t) {
   vec2 q=eye.xz+ray.xz*max(0.,2190.-eye.y)/max(.028,ray.y);
   return (q+vec2(-2.6,.94)*t)/11196.+vec2(.318,.549);
 }
 float cloudCover(vec2 uv) {
   float bank=texture2D(cloudField,uv).r;
   float shell=texture2D(cloudField,uv*3.77).r;
   return .84*bank+.39*shell-.106;
 }
 `
export const cloudLight = `
 vec3 scatteredSky(vec3 color,vec3 world,vec3 ray,vec3 sun,float t,float night){
   float power=plain*(1.-night)*smoothstep(.011,.134,ray.y)*(1.-smoothstep(680.,1960.,world.y));
   if(power<=.0001)return color;
   vec2 uv=layerUV(world,ray,t);
   float density=cloudCover(uv);
   float high=texture2D(cloudField,uv*23.63).r;
   float edge=texture2D(cloudField,uv+.014*sun.xz).r;
   float f=smoothstep(.543,.716,density+.17*(high-.5));
   float backlight=pow(max(0.,dot(ray,sun)),5.7);
   float depth=clamp(edge*.74+density*.64-.41,0.,1.);
   vec3 top=mix(vec3(.927,.824,.728),vec3(1.61,1.212,.93),backlight);
   vec3 body=mix(top,vec3(.29,.34,.408),smoothstep(.257,.641,depth));
   vec3 base=color*vec3(.744,.861,.989);
   body+=vec3(1.31,.89,.58)*backlight*(1.-f);
   vec3 bank=mix(base,body*f*.60+base*(1.-.68*f),.94);
   return mix(color,bank,power);
 }
 `
