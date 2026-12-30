// Shared by the web editor, the CLI, the renderer and the automated checks.
export const kinds = {
  palace: '宫殿与双阙',
  hall: '大殿',
  gate: '城门',
  tower: '楼阁',
  pagoda: '木檐塔',
  brick: '方形砖塔',
  iron: '八角砖塔',
  temple: '寺院',
  circle: '圆形坛殿',
  garden: '园林',
  market: '市集',
  pavilion: '水榭',
  five: '五桥',
  seven: '七桥',
  courtgate: '殿式宫门',
  stone: '平桥',
  bow: '木拱桥',
  street: '街巷',
  watergate: '水门',
  causeway: '堤桥',
}
// Keep finish choices narrow. Pitched roofs use a specific site's numbered reference.
export const roofMaterials = {
  grey: '灰陶瓦',
  greyGreen: '灰黑瓦 · 绿琉璃剪边',
  blackGreen: '黑琉璃瓦 · 绿琉璃剪边',
  yellow: '黄琉璃瓦',
  blue: '蓝琉璃瓦',
  green: '绿琉璃瓦',
}
export const canCover = (kind) =>
  [
    'palace',
    'hall',
    'courtgate',
    'gate',
    'tower',
    'pavilion',
    'circle',
    'temple',
    'garden',
    'watergate',
    'pagoda',
  ].includes(kind)
export const themes = { tang: '里坊城郭', song: '汴水市街', lake: '江南湖山', capital: '宫城中轴' }
export const basis = ['考古', '文献', '研究', '遗存']
// Cities with large plans use the same metric coordinates in the renderer, map and editor.
export const span = (city) => city?.extent ?? 500
export const siteLimit = (city) => span(city) - 22
export const coords = [-478, 478]
export const rangeNote = (city) =>
  city?.extent
    ? '按米游览 · 外郭约 9.72 × 8.65 公里。街坊位置和地势含推演。'
    : '位置关系示意，距离已压缩。'
export const kindsOfWays = ['road', 'avenue', 'river', 'wall', 'moat', 'causeway']
export const kindsOfZones = [
  'ward',
  'house',
  'bazaar',
  'forest',
  'court',
  'park',
  'garden',
  'plaza',
]
export function levelsOf(kind) {
  return { iron: 13, brick: 7, pagoda: 5, tower: 3, gate: 2, hall: 2, palace: 2 }[kind]
}
export function baysOf(kind) {
  return { hall: 9, courtgate: 9, palace: 9, garden: 5, temple: 5, tower: 5, gate: 7 }[kind]
}
// Width/depth of the reserved lot, in scene units. These are not field measurements.
export const lots = {
  palace: [152, 92],
  hall: [105, 85],
  gate: [78, 34],
  tower: [51, 46],
  pagoda: [48, 48],
  brick: [56, 56],
  iron: [40, 40],
  temple: [78, 77],
  circle: [90, 90],
  garden: [106, 85],
  market: [94, 78],
  pavilion: [32, 32],
  five: [94, 34],
  seven: [136, 34],
  courtgate: [90, 30],
  stone: [35, 51],
  bow: [24, 59],
  street: [38, 70],
  watergate: [28, 76],
  causeway: [34, 56],
}
export function radiusOf(f) {
  return Math.max(...lots[f.kind]) * 0.5 * (f.size ?? 1)
}
export function starterPlan(theme) {
  const plan = { ways: [], zones: [], lakes: [] }
  const way = (kind, width, points) => plan.ways.push({ kind, width, points })
  const zone = (kind, ...rect) => plan.zones.push({ kind, rect })
  way('wall', 4, [
    [-315, -320],
    [315, -320],
    [315, 320],
    [-315, 320],
    [-315, -320],
  ])
  way('avenue', 25, [
    [0, -318],
    [0, 318],
  ])
  if (theme === 'song')
    way('river', 36, [
      [-510, -91],
      [510, -91],
    ])
  else
    way('road', 16, [
      [-315, 0],
      [315, 0],
    ])
  if (theme === 'lake')
    plan.lakes.push([
      [-500, -250],
      [-150, -220],
      [-92, -40],
      [-115, 180],
      [-366, 268],
      [-510, 220],
    ])
  for (let i = -3; i < 3; i++)
    for (let j = -3; j < 3; j++) {
      if (![-1, 0].includes(i) || ![-1, 0].includes(j))
        zone(
          theme === 'tang' ? 'ward' : theme === 'song' ? 'bazaar' : 'house',
          i * 100 + 14,
          j * 100 + 14,
          72,
          72,
        )
    }
  return plan
}
