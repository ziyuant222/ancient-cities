import type { Viewer } from '../viewer'
import { lens } from '../travel'
import { radians } from '../geometry'

type Vec = [number, number, number]
/** Positions are local metres east, height above relief, south. The camera
 * and the point of interest travel independently, like a dolly and a head.
 * frames gives the compact 24 fps reel cut, seconds the slower guided visit. */
export interface Shot {
  id: string
  site: string
  title: string
  detail: string
  from: Vec
  look: Vec
  to: Vec
  target: Vec
  fov: number
  focus: number
  // Pull back and refocus during the handoff between two speakers.
  reveal?: { begin: number; end: number; focus: number; fov: number }
  night: number
  time: number
  frames: number
  seconds: number
}

export const sequence: Shot[] = [
  {
    id: 'market',
    site: 'xishi',
    title: '西市 · 十字街',
    detail: '俯看西市东北街口。两横两纵的市街把市区分成九个街区。',
    from: [-2956.3, 11.65, 896],
    look: [-2952.5, 2.39, 851],
    to: [-2955.6, 8.91, 875],
    target: [-2953, 2.96, 837],
    fov: 40,
    focus: 0,
    night: 0,
    time: 11,
    frames: 86,
    seconds: 6,
  },
  {
    id: 'tea',
    site: 'xishi',
    title: '西市 · 风炉煮茶',
    detail: '釜下燃火，沸水起雾。茶具参考唐代器物，铺面和交易情景为推演。',
    from: [-2957.13, 1.59, 878.6],
    look: [-2959.53, 1.39, 875],
    to: [-2955.79, 1.544, 878.2],
    target: [-2959.363, 1.392, 875.4],
    fov: 37,
    focus: 4.3,
    night: 0,
    time: 28,
    frames: 108,
    seconds: 6,
  },
  {
    id: 'wares',
    site: 'xishi',
    title: '西市 · 绢帛',
    detail: '斜阳照进檐下的布肆。麻布幌子、绢匹与陶罐分开上色，店址为设想。',
    from: [-2954.18, 1.727, 897.2],
    look: [-2948.4, 1.08, 892.5],
    to: [-2953.91, 1.393, 895.9],
    target: [-2948.6, 1.124, 891.3],
    fov: 33,
    focus: 6.3,
    night: 0,
    time: 31.6,
    frames: 51,
    seconds: 6,
  },
  {
    id: 'shawl',
    site: 'xishi',
    title: '西市 · 选瓷',
    detail: '客人捧起青釉盏，问身旁的老者能否配成一对。髻上簪花，额前花钿取意于唐代彩绘女俑。',
    from: [-2946.032, 1.492, 858.762],
    look: [-2947.554, 1.324, 859.723],
    to: [-2945.063, 1.611, 859.472],
    target: [-2947.483, 1.217, 859.103],
    fov: 32,
    focus: 1.862,
    reveal: { begin: 0.176, end: 0.503, focus: 2.573, fov: 33.517 },
    night: 0,
    time: 9.19,
    frames: 166,
    seconds: 7.4,
  },
  {
    id: 'camel',
    site: 'xishi',
    title: '西市 · 驮囊',
    detail: '驼背两侧分悬货囊与水壶。驮具轮廓取意于唐代三彩骆驼俑。',
    from: [-2951.8, 1.671, 878],
    look: [-2949.4, 1.83, 881.4],
    to: [-2951, 1.633, 877.97],
    target: [-2949.26, 1.73, 881.75],
    fov: 39,
    focus: 4.3,
    night: 0,
    time: 37,
    frames: 54,
    seconds: 6,
  },
  {
    id: 'street',
    site: 'xishi',
    title: '西市 · 商旅',
    detail: '驼队沿十六米宽的土路穿过街口。留意行人的圆领袍、翻领窄袖与披帛。',
    from: [-2946, 1.57, 845.68],
    look: [-2955.7, 1.39, 840.06],
    to: [-2944.19, 1.83, 844.516],
    target: [-2951.66, 1.473, 840.3],
    fov: 31,
    focus: 7.32,
    night: 0,
    time: 12.1,
    frames: 89,
    seconds: 4.25,
  },
  {
    id: 'span',
    site: 'zhuque',
    title: '朱雀街 · 五桥',
    detail: '一渠横穿大街，桥面分五路。木柱、石础和桥台有迹可循，栏杆式样为推演。',
    from: [58, 1.07, 1646.72],
    look: [34, 1.44, 1640],
    to: [53, 1.35, 1645.35],
    target: [31, 1.73, 1640],
    fov: 32,
    focus: 23,
    night: 0,
    time: 31,
    frames: 65,
    seconds: 6,
  },
  {
    id: 'horses',
    site: 'zhuque',
    title: '朱雀街 · 过桥',
    detail: '沿东侧木桥跟随骑手。幞头、长靴与鞍鞯取意于唐代骑马俑。',
    from: [28.59, 1.32, 1654.9],
    look: [34, 1.39, 1653.98],
    to: [28.4, 1.59, 1659.3],
    target: [34, 1.23, 1659.17],
    fov: 34,
    focus: 5.5,
    night: 0,
    time: 31,
    frames: 81,
    seconds: 3.375,
  },
  {
    id: 'avenue',
    site: 'zhuque',
    title: '朱雀街 · 中轴',
    detail:
      '从朱雀门向南望，远处是终南山。到明德门，大街长约五公里，两沟之间的路面宽约一百二十七米。',
    from: [4, 45, 501],
    look: [0, 12, 2023],
    to: [5, 78, 650],
    target: [0, 10, 1855],
    fov: 40,
    focus: 0,
    night: 0,
    time: 31,
    frames: 65,
    seconds: 6,
  },
  {
    id: 'daci',
    site: 'dayan',
    title: '慈恩寺 · 雁塔',
    detail: '俯瞰晋昌坊内的寺院。塔身采用七层意象，院落只示意大致关系。',
    from: [2180, 52, 4221],
    look: [2111, 32, 4080],
    to: [2131, 42, 4215],
    target: [2110, 31, 4080],
    fov: 35,
    focus: 0,
    night: 0,
    time: 31,
    frames: 68,
    seconds: 6,
  },
  {
    id: 'tablet',
    site: 'dayan',
    title: '慈恩寺 · 石楣',
    detail: '塔下南门两侧立碑。砖券与门楣保留了深度，碑文留空，券门与塔身外观为推演。',
    from: [2104.98, 3.39, 4100.66],
    look: [2110, 4.87, 4090],
    to: [2108.32, 3.97, 4099.5],
    target: [2110.2, 4.92, 4090.3],
    fov: 42.4,
    focus: 11,
    night: 0,
    time: 32.41,
    frames: 49,
    seconds: 5.4,
  },
  {
    id: 'gate',
    site: 'danfeng',
    title: '大明宫 · 丹凤门',
    detail: '五条门道依次排开。远望门楼时，也能看见两侧连续的夯土宫墙。',
    from: [2070, 6.92, -3089],
    look: [2110, 12, -3200],
    to: [2081, 5.35, -3105],
    target: [2110, 13.46, -3200],
    fov: 33,
    focus: 0,
    night: 0,
    time: 31,
    frames: 62,
    seconds: 6,
  },
  {
    id: 'chiwei',
    site: 'danfeng',
    title: '丹凤门 · 鸱尾',
    detail:
      '从城楼脊端向南望长街与终南山。门址出土过鸱尾残片，这里的卷尾和背部短棱取意于馆藏唐鸱尾。',
    from: [2119.08, 36.04, -3208.38],
    look: [2123.01, 35.41, -3199.83],
    to: [2123.79, 35.983, -3208.74],
    target: [2124.46, 35.09, -3199.46],
    fov: 29,
    focus: 8.96,
    night: 0,
    time: 30.7,
    frames: 66,
    seconds: 6,
  },
  {
    id: 'hanyuan',
    site: 'hanyuan',
    title: '大明宫 · 含元殿',
    detail: '沿殿南御道抬头，殿阁立在龙首原高处。台基、坡道与殿身依次展开。',
    from: [2038.44, 15.9, -3663],
    look: [2110, 15.75, -3810],
    to: [2051.1, 21.62, -3669],
    target: [2110, 15.93, -3810],
    fov: 32.5,
    focus: 0,
    night: 0,
    time: 31,
    frames: 70,
    seconds: 6,
  },
  {
    id: 'threshold',
    site: 'hanyuan',
    title: '含元殿 · 前檐',
    detail: '柱下方础约一米四宽。门窗参考唐代木构实例，铺首、钉列与地砖位置为推演。',
    from: [2090, 11.96, -3790.6],
    look: [2098.4, 13.094, -3800.4],
    to: [2094.68, 12.03, -3792.1],
    target: [2100.37, 12.962, -3800.31],
    fov: 37,
    focus: 12,
    night: 0,
    time: 41.17,
    frames: 55,
    seconds: 6,
  },
  {
    id: 'longshou',
    site: 'hanyuan',
    title: '龙首原 · 南望',
    detail: '越过含元殿，御道、水渠、三桥和丹凤门依次铺开。两座建筑的中轴相合，相距约六百一十米。',
    from: [2139, 61.25, -3902],
    look: [2108, 18, -3224],
    to: [2117, 123.8, -3860],
    target: [2094, 15, -2935],
    fov: 44,
    focus: 0,
    night: 0,
    time: 33,
    frames: 76,
    seconds: 7,
  },
  {
    id: 'corridor',
    site: 'taiye',
    title: '太液池 · 水廊',
    detail: '柱列投下长影。水中石础提供廊桥线索，柱高、色彩与屋盖为推演。',
    from: [2112, 2.51, -4654],
    look: [2062, 2.28, -4654],
    to: [2102, 2.52, -4654],
    target: [2062, 2.28, -4654],
    fov: 46,
    focus: 0,
    night: 0,
    time: 31,
    frames: 54,
    seconds: 6,
  },
  {
    id: 'pavilion',
    site: 'taiye',
    title: '太液池 · 临水',
    detail: '从池面回望廊亭。水面映出屋脊、勾栏和柱列，倒影随视线移动。',
    from: [2139, 2.132, -4687],
    look: [2114, 3.152, -4654],
    to: [2131, 1.891, -4686],
    target: [2110, 3.114, -4654],
    fov: 35,
    focus: 0,
    night: 0,
    time: 31,
    frames: 68,
    seconds: 6,
  },
  {
    id: 'lotustile',
    site: 'taiye',
    title: '太液池 · 莲花瓦当',
    detail: '水榭筒瓦末端压出莲花和珠圈。遗址曾出土莲花瓦当，直径和纹样参考另一件唐代藏品。',
    from: [2111.271, 7.135, -4662.173],
    look: [2112.079, 6.79, -4661.49],
    to: [2111.843, 6.983, -4662.048],
    target: [2112.712, 6.772, -4661.49],
    fov: 34,
    focus: 1.034,
    night: 0,
    time: 27,
    frames: 57,
    seconds: 5.5,
  },
  {
    id: 'lotus',
    site: 'qujiang',
    title: '曲江 · 荷岸',
    detail: '城东南的水岸，垂柳与荷叶挡住近处的水面。岸线、花期与植被为意象。',
    from: [4212.7, 1.047, 4679.8],
    look: [4251, 2.31, 4681.6],
    to: [4214.3, 1.122, 4679.2],
    target: [4251, 2.3, 4681.5],
    fov: 36,
    focus: 5.82,
    night: 0,
    time: 31,
    frames: 67,
    seconds: 6,
  },
  {
    id: 'dance',
    site: 'anfu',
    title: '安福门 · 踏歌',
    detail:
      '先天二年上元节，张鷟记下安福门外灯下踏歌的情景。此处取联袖、踏节之意，舞步与队形为创作。',
    from: [-1521.36, 1.12, -1499.52],
    look: [-1517.91, 1.31, -1494.11],
    to: [-1520.17, 1.43, -1497.38],
    target: [-1517.45, 1.35, -1493.11],
    fov: 28,
    focus: 4.3,
    night: 1,
    time: 56.2,
    frames: 81,
    seconds: 7,
  },
  {
    id: 'anfu',
    site: 'anfu',
    title: '安福门 · 灯轮',
    detail:
      '远处是皇城西门，近处是复层灯架。高二十丈见于笔记，数值可能夸饰，层数与锦帛装饰经过推演。',
    from: [-1561, 1.89, -1466],
    look: [-1497, 19.8, -1481],
    to: [-1578, 8.34, -1459],
    target: [-1497, 22.4, -1484],
    fov: 55,
    focus: 0,
    night: 1,
    time: 59.57,
    frames: 94,
    seconds: 8,
  },
  {
    id: 'dusk',
    site: 'xishi',
    title: '西市 · 节夜想象',
    detail: '借上元放夜设想一段灯市。唐代有市时与夜禁，不能据此推断西市夜夜通宵。',
    from: [-2954.1, 2.313, 892.7],
    look: [-2954, 2.44, 837],
    to: [-2954.65, 1.941, 879.3],
    target: [-2956, 2.2, 832],
    fov: 41,
    focus: 0,
    night: 1,
    time: 61,
    frames: 102,
    seconds: 8,
  },
]

/** Cuts never change geometry or add an exclusive backdrop. Use the same
 * shadow maps, LOD, articulated cast and shore reflections as free travel. */
export function compose(v: Viewer, shot: Shot, t: number, cut = false) {
  const u = Math.max(0, Math.min(1, t))
  const { reveal } = shot
  let k = u * 0.79 + u * u * (3 - 2 * u) * 0.21
  if (reveal) {
    const q = Math.max(0, Math.min(1, (u - reveal.begin) / (reveal.end - reveal.begin)))
    k = 0.285 * k + 0.715 * q * q * (3 - 2 * q)
  }
  const fov = shot.fov + ((reveal?.fov ?? shot.fov) - shot.fov) * k
  const mix = (a: Vec, b: Vec, i: number) => a[i] + (b[i] - a[i]) * k
  const x = mix(shot.from, shot.to, 0),
    h = mix(shot.from, shot.to, 1),
    z = mix(shot.from, shot.to, 2)
  const tx = mix(shot.look, shot.target, 0),
    ty = mix(shot.look, shot.target, 1),
    tz = mix(shot.look, shot.target, 2)
  const { camera, pen } = v
  // Allow a wider vertical field for the same subject on narrow screens.
  const portrait = Math.max(0, Math.min(1, (1.14 - camera.aspect) / 0.66))
  const fitting = reveal
    ? 1.88 + 1.45 * k
    : shot.id === 'gate' || shot.id === 'hanyuan' || shot.id === 'horses'
      ? 2.16
      : 1.88
  const adjusted =
    (2 *
      Math.atan(
        Math.tan(fov * radians * 0.5) *
          Math.min(fitting, Math.max(1, (reveal ? 1.49 : 1.41) / camera.aspect)),
      )) /
    radians
  lens(v, adjusted, Math.max(0.048, (h - 2) * 0.008, (h - 174) * 0.367))
  camera.position.set(x, h + pen.ground.elevation(x, z), z)
  camera.lookAt(tx, ty + pen.ground.elevation(tx, tz), tz)
  // Keep the stove, headdress and animal's eyes inside a portrait frame.
  // Off-centre features would otherwise disappear when cropping to a phone.
  let pan = 0
  if (portrait > 0) {
    const reframe: Record<string, [number, number]> = {
      tea: [17, -1.7],
      shawl: [2.37 * (1 - k) - 2.28 * k, 2.1],
      tablet: [0, 1.3],
      threshold: [2.4, 1.24],
      camel: [9.3, -0.9],
      wares: [3.1, 0],
      lotus: [-11, -5.9],
      street: [-5, 0],
      horses: [-0.9, 0],
      gate: [0, 1.9],
      dance: [2.3, 0],
      anfu: [9.4, 2.1],
    }
    const [a, b] = reframe[shot.id] ?? [0, 0]
    pan = a * portrait
    camera.rotateY(pan * radians)
    camera.rotateX(b * portrait * radians)
  }
  camera.updateMatrixWorld()
  v.pose = [x, z, h, Math.min(420, 49 + h * 1.23), Math.atan2(x - tx, z - tz) / radians + pan, 0]
  v.fog.density = 0.98 / (1095 + h * 5.47)
  pen.showNearby(camera)
  v.film.focus.value = shot.focus + ((reveal?.focus ?? shot.focus) - shot.focus) * k
  if (cut) v.shadows()
}
