import {
  canCover,
  roofMaterials,
  basis,
  kinds,
  themes,
  kindsOfZones,
  kindsOfWays,
  span,
  siteLimit,
  starterPlan,
} from './catalog.mjs'
export const slug = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/
export function validId(id) {
  return (
    typeof id === 'string' &&
    id.length <= 42 &&
    slug.test(id) &&
    !/^(?:com[0-9]|lpt[0-9]|con|prn|nul|aux)$/i.test(id)
  )
}
export function safeUrl(x) {
  if (
    typeof x !== 'string' ||
    x.length > 600 ||
    !/^https:\/\//.test(x) ||
    /[\s\\<>"`\u0000-\u001f]/.test(x)
  )
    return false
  try {
    const url = new URL(x)
    return url.protocol === 'https:' && !url.username && !url.password && url.hostname.includes('.')
  } catch {
    return false
  }
}
function check(ok, msg) {
  if (!ok) throw new Error(msg)
}
function record(v, fields, label) {
  check(v && typeof v === 'object' && !Array.isArray(v), label + ' 需要对象')
  const allowed = fields.split(' ')
  for (const key of Object.keys(v)) check(allowed.includes(key), label + ' 有未知字段 ' + key)
}
function string(v, label, max = 160, min = 1) {
  check(
    typeof v === 'string' &&
      v.trim().length >= min &&
      v.length <= max &&
      !/[\x00-\x1f\u202a-\u202e\u2066-\u2069]/.test(v),
    label + ' 应为 ' + min + ' 至 ' + max + ' 字的单行文本',
  )
}
function num(n, min, max, label) {
  check(Number.isFinite(n) && n >= min && n <= max, label + ' 需在 ' + min + ' 到 ' + max + ' 之间')
}
function list(v, label, min, max = min) {
  check(
    Array.isArray(v) && v.length >= min && v.length <= max,
    label + ' 数量需为 ' + min + (min === max ? '' : ' 到 ' + max),
  )
}
function point(v, label, lo = -550, hi = 550) {
  list(v, label, 2)
  for (const k of v) num(k, lo, hi, label)
}
function pose(p, label, city) {
  list(p, label, 6)
  point(p.slice(0, 2), label, -siteLimit(city), siteLimit(city))
  num(p[2], 0, 125, label)
  num(p[3], 10, span(city) * 3, label)
  num(p[4], -360, 360, label)
  num(p[5], 3, 88, label)
}
function identifier(id, label) {
  check(validId(id), label + ' 需以英文小写字母开头，仅含小写字母、数字和短横线，最多 42 字符')
}
export function validateSite(s, city = undefined) {
  record(
    s,
    'id name kind at text uncertain evidence size levels bays passages angle view approach roof',
    '地标',
  )
  identifier(s.id, '地标 ID')
  string(s.name, '地标名称', 32)
  check(typeof s.kind === 'string' && Object.hasOwn(kinds, s.kind), '请选择建筑类型')
  point(s.at, s.name + ' 坐标', -siteLimit(city), siteLimit(city))
  string(s.text, '地标介绍', 480)
  string(s.uncertain, '推演部分', 360)
  if (s.approach !== undefined) {
    list(s.approach, '步行视角', 3)
    point(s.approach.slice(0, 2), '相对位置', -160, 160)
    num(s.approach[2], -40, 65, '俯仰角')
  }
  if (s.view !== undefined) pose(s.view, '地标视角', city)
  if (s.angle !== undefined) num(s.angle, -360, 360, '朝向')
  if (s.size !== undefined) num(s.size, 0.3, 2, '缩放')
  if (s.levels !== undefined) {
    num(s.levels, 1, ['hall', 'gate', 'palace'].includes(s.kind) ? 2 : 15, '层数')
    check(Number.isInteger(s.levels), '层数须为整数')
  }
  if (s.bays !== undefined) {
    num(s.bays, 1, 15, '开间')
    check(Number.isInteger(s.bays), '开间须为整数')
  }
  if (s.passages !== undefined) {
    check(s.kind === 'gate', '只有城门可以指定门道数')
    num(s.passages, 1, 7, '门道数')
    check(Number.isInteger(s.passages), '门道数须为整数')
  }
  list(s.evidence, '证据', 1, 10)
  s.evidence.forEach(validateClaim)
  if (s.roof !== undefined) {
    check(canCover(s.kind), '该类型不支持单独指定屋面')
    record(s.roof, 'material evidence', '屋面')
    check(
      typeof s.roof.material === 'string' && Object.hasOwn(roofMaterials, s.roof.material),
      '请选择支持的屋面材料',
    )
    check(
      Number.isInteger(s.roof.evidence) &&
        s.roof.evidence >= 1 &&
        s.roof.evidence <= s.evidence.length,
      '请在资料出处中选择一条支持屋面用材的依据',
    )
  }
  return s
}
function validateClaim(e) {
  record(e, 'basis claim title url', '证据')
  check(basis.includes(e.basis), '依据类型错误')
  string(e.title, '来源标题', 160)
  string(e.claim, '史料所支持的判断', 360)
  check(safeUrl(e.url), '请提供来源网页的完整 HTTPS 地址')
}
export function validateCity(c) {
  record(c, 'id name era period theme summary intro seed home walk sites plan extent', '城市')
  identifier(c.id, '城市 ID')
  check(!['index', 'evidence', 'manifest'].includes(c.id), '该城市 ID 由发布目录保留')
  string(c.name, '城名', 18)
  string(c.era, '朝代', 14)
  string(c.period, '年代范围', 68)
  check(typeof c.theme === 'string' && Object.hasOwn(themes, c.theme), '请选择城市风貌')
  string(c.summary, '城市短句', 64)
  string(c.intro, '城市简介', 600)
  num(c.seed, 0, 2147483647, '种子')
  check(Number.isInteger(c.seed), '种子应为整数')
  if (c.extent !== undefined)
    check(c.extent === 5800 && c.id === 'changan' && c.theme === 'tang', '大城范围目前用于唐长安')
  const outer = span(c),
    mapEdge = outer + 50
  pose(c.home, '默认视角', c)
  list(c.walk, '漫游起点', 3)
  point(c.walk.slice(0, 2), '漫游起点', -siteLimit(c), siteLimit(c))
  num(c.walk[2], -360, 360, '漫游朝向')
  list(c.sites, '地标', 1, 80)
  const ids = new Set()
  for (const s of c.sites) {
    validateSite(s, c)
    check(!ids.has(s.id), '城内地标 ID 重复 ' + s.id)
    ids.add(s.id)
  }
  if (c.plan !== undefined) {
    record(c.plan, 'ways zones lakes routes evidence', '布局')
    const { ways, zones, lakes } = c.plan
    if (c.plan.evidence !== undefined) {
      list(c.plan.evidence, '城图依据', 0, 200)
      c.plan.evidence.forEach(validateClaim)
    }
    if (c.plan.routes !== undefined) {
      list(c.plan.routes, '场景路线', 0, c.extent ? 96 : 64)
      let total = 0
      for (const r of c.plan.routes) {
        record(r, 'kind from to count', '场景路线')
        check(['walk', 'attendants', 'skiff', 'sail'].includes(r.kind), '未知场景路线类型')
        const boat = r.kind === 'skiff' || r.kind === 'sail'
        point(r.from, '路线起点', -outer, outer)
        point(r.to, '路线终点', -outer, outer)
        check(
          Math.hypot(r.from[0] - r.to[0], r.from[1] - r.to[1]) >= (boat ? 24 : 5),
          '场景路线太短',
        )
        num(r.count, 1, boat ? 5 : 32, '路线数量')
        check(Number.isInteger(r.count), '路线数量应为整数')
        total += r.count * (boat ? 8 : 1)
      }
      check(total <= (c.extent ? 1440 : 360), '路线中的人物和船只过多')
    }
    list(ways, '线要素', 0, 120)
    list(zones, '分区', 0, 160)
    list(lakes, '湖泊', 0, 18)
    let length = 0,
      area = 0
    for (const w of ways) {
      record(w, 'kind width points', '线要素')
      check(kindsOfWays.includes(w.kind), '未知线类型')
      num(w.width, 1, c.extent ? 200 : 125, '线宽')
      list(w.points, '折点', 2, 60)
      for (let i = 0; i < w.points.length; i++) {
        const p = w.points[i]
        point(p, '线要素坐标', -mapEdge, mapEdge)
        if (i) {
          const prev = w.points[i - 1],
            len = Math.hypot(p[0] - prev[0], p[1] - prev[1])
          check(len > 0.1, '相邻折点重合')
          length += len
        }
      }
    }
    for (const z of zones) {
      record(z, 'kind rect', '分区')
      check(kindsOfZones.includes(z.kind), '未知分区类型')
      list(z.rect, '分区矩形', 4)
      const [x, y, w, d] = z.rect
      point([x, y], '分区起点', -mapEdge, mapEdge)
      point([x + w, y + d], '分区终点', -mapEdge, mapEdge)
      num(w, 1, mapEdge * 2, '宽')
      num(d, 1, mapEdge * 2, '深')
      area += w * d
    }
    for (const l of lakes) {
      list(l, '湖泊顶点', 3, 128)
      for (const p of l) point(p, '湖泊坐标', -mapEdge, mapEdge)
    }
    check(length <= 84 * outer && area <= 6.4 * outer * outer, '布局过于密集，请减少重叠与线段')
  }
  return c
}
export function validateCatalog(cities) {
  const ids = new Set()
  for (const c of cities) {
    validateCity(c)
    check(!ids.has(c.id), '城市 ID 已存在 ' + c.id)
    ids.add(c.id)
  }
  return cities
}
// A compact revision hint, never used for authentication.
export function revision(obj) {
  let h = 2166136261
  for (const ch of JSON.stringify(obj)) h = Math.imul(h ^ ch.codePointAt(0), 16777619)
  return (h >>> 0).toString(36)
}
// Sequential edits only touch map features. A city ID, landmark or camera cannot be replaced here.
export function planOf(c) {
  return c.plan ?? starterPlan(c.theme)
}
export function changePlan(c, edits) {
  list(edits, '城图修改', 0, 60)
  const plan = structuredClone(planOf(c))
  for (const e of edits) {
    record(e, 'layer index value', '城图操作')
    check(['ways', 'zones', 'lakes', 'routes'].includes(e.layer), '未知图层')
    const features = plan[e.layer] ?? (plan[e.layer] = [])
    check(Number.isInteger(e.index) && e.index >= 0 && e.index <= features.length, '无效城图序号')
    if (e.value === null) {
      check(e.index < features.length, '城图要素不存在')
      features.splice(e.index, 1)
    } else {
      check(typeof e.value === 'object', '城图修改需要有效的要素')
      features[e.index] = e.value
    }
  }
  return validateCity({ ...c, plan }).plan
}
export function applyProposal(cities, p) {
  record(p, 'version action cityId previous city site reason edits source', '提案')
  if (p.action !== 'layout')
    check(p.edits === undefined && p.source === undefined, '只有城图提案可以提交图层修改')
  check(p.version === 1, '不支持的提案版本')
  identifier(p.cityId, '城市 ID')
  string(p.reason, '变更说明', 350)
  const c = cities.find((c) => c.id === p.cityId)
  if (p.action === 'new') {
    check(!c, '城市 ID 已存在')
    check(p.city?.id === p.cityId && !p.site && !p.previous, '新城市 ID 或字段不一致')
    return validateCity(p.city)
  }
  check(c, '没有找到现有城市')
  check(!p.city, '地标提案不应替换城市')
  if (p.action === 'layout') {
    check(!p.site, '城图提案不能改变地标')
    const original = planOf(c)
    check(p.previous === revision(original), '城图已更新，请用最新版本重新核对')
    list(p.edits, '城图修改', 1, 60)
    const plan = changePlan(c, p.edits)
    check(revision(plan) !== revision(original), '城图还没有改动')
    const historical = p.edits.some((e) => e.layer !== 'routes')
    if (historical || p.source !== undefined) {
      check(p.source, '街坊、水系和道路的修改需提供依据')
      validateClaim(p.source)
      if (!plan.evidence?.some((e) => revision(e) === revision(p.source)))
        plan.evidence = [...(plan.evidence ?? []), p.source]
    }
    return validateCity({ ...c, plan })
  }
  const site = validateSite(p.site, c),
    existing = c.sites.find((s) => s.id === site.id)
  if (p.action === 'add') check(!existing && !p.previous, '城内已有这个 ID，请改用修订')
  else {
    check(p.action === 'edit' && existing, '找不到需要修订的地标')
    check(revision(existing) === p.previous, '原条目已变化，请用最新版本重新核对')
    check(revision(existing) !== revision(site), '还没有改动，请先修改条目')
  }
  return validateCity({
    ...c,
    sites: existing ? c.sites.map((s) => (s.id === site.id ? site : s)) : [...c.sites, site],
  })
}
export function parseProposal(text) {
  check(typeof text === 'string' && text.length < 100000, '提案过大')
  const match = text.match(/```json\s*([\s\S]*?)\s*```/)
  return JSON.parse(match ? match[1] : text)
}
