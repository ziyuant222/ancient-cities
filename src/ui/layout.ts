import type {
  City,
  Claim,
  Feature,
  Layer,
  Plan,
  PlanEdit,
  Point,
  Proposal,
  Way,
  Zone,
  Route,
} from '../types'
import { basis } from '../catalog.mjs'
import { changePlan, planOf, revision } from '../validate.mjs'
import { atlas } from './map'
import { $, esc, head, openModal, icon, errorText } from './base'
import './layout.css'

const layers = { ways: '街道与水系', zones: '街坊与林地', lakes: '湖泊', routes: '行人和舟船' }
const tools = {
  ways: {
    road: '街道',
    avenue: '大街',
    wall: '城墙',
    river: '河渠',
    moat: '护城河',
    causeway: '长堤',
  },
  zones: {
    ward: '里坊',
    house: '民居',
    bazaar: '街市',
    forest: '树林',
    garden: '庭园',
    court: '宫苑',
    park: '园地',
    plaza: '广场',
  },
  lakes: { lake: '湖泊' },
  routes: { walk: '行人', attendants: '仪卫', skiff: '篷船', sail: '帆船' },
}
const kindOf = (v: Feature) => (Array.isArray(v) ? 'lake' : v.kind)
export const featureName = (v: Feature) =>
  Object.assign({}, ...Object.values(tools))[kindOf(v)] as string
export function pointsOf(v: Feature): Point[] {
  if (Array.isArray(v)) return v
  if ('points' in v) return v.points
  if ('from' in v) return [v.from, v.to]
  const [x, z, w, d] = v.rect
  return [
    [x, z],
    [x + w, z + d],
  ]
}
export function mapFocus(v: Feature) {
  const pts = pointsOf(v)
  const xs = pts.map((p) => p[0]),
    zs = pts.map((p) => p[1])
  const left = Math.min(...xs),
    right = Math.max(...xs),
    top = Math.min(...zs),
    bottom = Math.max(...zs)
  return {
    x: (left + right) * 0.5,
    z: (top + bottom) * 0.5,
    span: Math.max(right - left, bottom - top),
  }
}
const choices = (dict: Record<string, string>) =>
  Object.entries(dict)
    .map(([id, text]) => `<option value="${id}">${text}</option>`)
    .join('')
const instructions = {
  ways: '按顺序点选折点。至少两个点，闭合城墙请回到首点。',
  zones: '点选矩形的两个对角。可以拖动角点调整范围。',
  lakes: '依次点选湖岸，至少三个点。首尾会自动连接。',
  routes: '点选起点和终点。路线按示意往返，注意避开障碍。',
}
import { span } from '../catalog.mjs'
export function editLayout(c: City, previous: Proposal | undefined, submit: (p: Proposal) => void) {
  const edits = previous?.edits?.slice() ?? []
  const half = span(c),
    k = half / 500,
    maxWidth = c.extent ? 200 : 125
  const source = previous?.source
  let plan: Plan = changePlan(c, edits)
  let layer: Layer = 'ways',
    index = -1,
    points: Point[] = [],
    dirty = false
  let drag = -1
  openModal(
    `${head('社区提案　/　' + c.era + ' · ' + c.name, '编辑城图')}
   <form id="builder" class="layout">
    <div class="drawing">
     <div>
       <div class="board" id="paper"></div>
       <div class="row-title"><span class="fine" id="coordinates">原点在城图中心 · 北 ↑</span><button type="button" class="text-btn" id="undo-step">${icon('undo', 15)}撤销上次操作</button></div>
     </div>
     <div class="palette">
       <label>图层<select id="layer">${choices(layers)}</select></label>
       <label>选择要素<select id="target"></select></label>
       <div class="two">
        <label id="feature-label">类型<select id="feature"></select></label>
        <label id="measure-label"><span>宽度</span><input type="number" step="any" id="measure" min="1" max="${maxWidth}" value="12"></label>
       </div>
       <div class="fine" id="tip"></div>
       <div class="two"><button id="pop" class="line-btn" type="button">撤回一点</button><button id="clear" class="line-btn" type="button">重新绘制</button></div>
       <div class="row-title"><button type="button" class="text-btn" id="remove">移除此项</button><button type="button" class="line-btn" id="record">记入提案</button></div>
       <div class="fine" id="steps" role="status"></div>
       <div class="warning" id="draw-error" role="alert"></div>
     </div>
    </div>
    <div id="map-source">
      <h3>城图依据</h3>
      <p class="fine">请说明哪个方位或布局关系有据可查，哪些是推演。仅编辑行人和舟船时可留空。</p>
      <div class="two source-fields">
      <label>依据<select name="type">${choices(Object.fromEntries(basis.map((b) => [b, b])))}</select></label>
      <label>来源标题或书目<input name="sourceTitle" maxlength="160" value="${esc(source?.title)}"></label></div>
      <label>资料链接<input type="url" name="sourceURL" value="${esc(source?.url)}" maxlength="600" placeholder="https://…"></label>
      <label>可核对的内容<textarea name="claim" rows="2" maxlength="360">${esc(source?.claim)}</textarea></label>
    </div>
    <label>本次贡献说明<textarea name="reason" required rows="2" maxlength="350" placeholder="说明修改范围、时代和不确定性">${esc(previous?.reason)}</textarea></label>
    <div class="warning" id="layout-error" role="alert"></div>
    <div class="form-footer"><span class="fine">点图绘制 · 拖动圆点调整</span><button type="button" class="quiet" data-action="close">取消</button><button type="submit" class="primary">${icon('eye')}预览城图</button></div>
   </form>`,
    'wide editor layout-modal',
  )
  const form = $<HTMLFormElement>('#builder'),
    paper = $('#paper'),
    layerSelect = $<HTMLSelectElement>('#layer'),
    pick = $<HTMLSelectElement>('#target'),
    kind = $<HTMLSelectElement>('#feature'),
    amount = $<HTMLInputElement>('#measure')
  const srcType = $<HTMLSelectElement>('#map-source [name=type]')
  srcType.value = source?.basis ?? '研究'
  const feats = () => plan[layer] ?? []
  const maxPts = () => (layer === 'ways' ? 60 : layer === 'lakes' ? 128 : 2)
  const warn = (text: string) => {
    $('#draw-error').textContent = text
  }
  function feature(): Feature {
    const k = kind.value
    if (points.length < (layer === 'lakes' ? 3 : 2)) throw Error('点数不足，请继续在图上选点。')
    if (layer === 'lakes') return points
    if (layer === 'zones') {
      const [[x, z], [a, b]] = points
      return {
        kind: k as Zone['kind'],
        rect: [Math.min(x, a), Math.min(z, b), Math.abs(a - x), Math.abs(b - z)],
      }
    }
    if (layer === 'routes')
      return {
        kind: k as Route['kind'],
        from: points[0],
        to: points[1],
        count: Number(amount.value),
      }
    return { kind: k as Way['kind'], width: Number(amount.value), points }
  }
  function draw() {
    $('#steps').textContent =
      `已记入 ${edits.length} 项　·　${points.length} 个点` + (dirty ? '　·　正在绘制' : '')
    $('#coordinates').textContent = points.length
      ? 'X ' + points.at(-1)![0] + '　Z ' + points.at(-1)![1]
      : '原点在城图中心 · 北 ↑'
    const outline =
      layer === 'zones' && points.length === 2
        ? [points[0], [points[1][0], points[0][1]], points[1], [points[0][0], points[1][1]]]
        : points
    const shape = layer === 'lakes' || layer === 'zones' ? 'polygon' : 'polyline'
    const width =
      layer === 'ways' ? Math.min(maxWidth, Math.max(5 * k, Number(amount.value))) : 6 * k
    const paths = (plan.routes ?? [])
      .map(
        (r) =>
          `<path d="M${r.from.join(' ')}L${r.to.join(' ')}" stroke="#235d56" stroke-width="${5 * k}" opacity=".78" stroke-dasharray="${13 * k} ${6 * k}"/>`,
      )
      .join('')
    const overlay = `${layer === 'routes' ? paths : ''}
    <${shape} points="${outline.join(' ')}" stroke="#a82f20" stroke-linejoin="round" stroke-width="${width}" fill="${shape === 'polygon' ? '#d95a3044' : 'none'}" opacity=".8"/>
    ${points.map(([x, z], i) => `<circle cx="${x}" cy="${z}" r="${13 * k}" fill="${i === drag ? '#db7d30' : '#fffaf2'}" stroke="#7e2012" stroke-width="${5 * k}"/><circle data-handle="${i}" cx="${x}" cy="${z}" r="${21 * k}" fill="transparent" style="cursor:grab"/>`).join('')}`
    paper.innerHTML = atlas({ ...c, plan }, 'layout').replace('</svg>', overlay + '</svg>')
    $<HTMLButtonElement>('#undo-step').disabled = !edits.length
    $<HTMLButtonElement>('#pop').disabled = !points.length
    $<HTMLButtonElement>('#remove').hidden = index < 0
  }
  function setTarget(n: number) {
    index = n
    const v = n < 0 ? null : feats()[n]
    points = v ? structuredClone(pointsOf(v)) : []
    kind.innerHTML = choices(tools[layer])
    if (v) kind.value = kindOf(v)
    const routes = layer === 'routes'
    const measure = $('#measure-label')
    $('span', measure).textContent = routes ? '数量' : '宽度'
    measure.hidden = layer === 'lakes' || layer === 'zones'
    $('#feature-label').hidden = layer === 'lakes'
    amount.value = String(
      v && 'width' in v ? v.width : v && 'count' in v ? v.count : routes ? 4 : 12,
    )
    amount.max = routes ? '32' : String(maxWidth)
    amount.step = routes ? '1' : 'any'
    $('#tip').textContent = instructions[layer]
    dirty = false
    warn('')
    draw()
  }
  function reset() {
    pick.innerHTML =
      '<option value="-1">＋ 新增要素</option>' +
      feats()
        .map(
          (v, i) =>
            `<option value="${i}">${String(i + 1).padStart(2, '0')} · ${esc(featureName(v))}　${pointsOf(v)[0].join(', ')}</option>`,
        )
        .join('')
    setTarget(-1)
  }
  function stage(value: Feature | null) {
    const op: PlanEdit = { layer, index: index < 0 ? feats().length : index, value }
    const updated = changePlan(c, [...edits, op])
    edits.push(op)
    plan = updated
    reset()
  }
  function commit() {
    if (!dirty) throw Error('请先绘制或修改城图。')
    stage(feature())
  }
  function switchTarget(slot: 'layer' | 'target') {
    const to = Number(pick.value)
    try {
      if (dirty) commit()
      if (slot === 'layer') {
        layer = layerSelect.value as Layer
        reset()
      } else {
        pick.value = String(to)
        setTarget(to)
      }
    } catch (e) {
      layerSelect.value = layer
      pick.value = String(index)
      warn(errorText(e) + ' 切换前可选择「重新绘制」放弃未完成部分。')
    }
  }
  layerSelect.onchange = () => switchTarget('layer')
  pick.onchange = () => switchTarget('target')
  kind.onchange = () => {
    dirty = points.length > 0
    draw()
  }
  amount.oninput = () => {
    dirty = points.length > 0
    draw()
  }
  const toPoint = (e: PointerEvent): Point => {
    const box = paper.getBoundingClientRect()
    const clamp = (n: number) => Math.round(Math.max(-half, Math.min(half, (2 * n - 1) * half)))
    return [clamp((e.clientX - box.left) / box.width), clamp((e.clientY - box.top) / box.height)]
  }
  paper.onpointerdown = (e) => {
    if (e.button !== 0 || !e.isPrimary) return
    const target = (e.target as Element).getAttribute('data-handle')
    if (target === null) {
      if (points.length >= maxPts()) {
        warn('已达点数上限。拖动圆点可更改位置。')
        return
      }
      drag = points.length
      points.push(toPoint(e))
      dirty = true
    } else drag = Number(target)
    paper.setPointerCapture(e.pointerId)
    warn('')
    draw()
  }
  paper.onpointermove = (e) => {
    if (drag < 0 || !paper.hasPointerCapture(e.pointerId)) return
    points[drag] = toPoint(e)
    dirty = true
    draw()
  }
  paper.onlostpointercapture = () => {
    drag = -1
    draw()
  }
  $('#pop').onclick = () => {
    points.pop()
    dirty = points.length > 0
    warn('')
    draw()
  }
  $('#clear').onclick = () => {
    points = []
    dirty = false
    warn('')
    draw()
  }
  $('#undo-step').onclick = () => {
    edits.pop()
    plan = changePlan(c, edits)
    reset()
  }
  $('#remove').onclick = () => {
    if (index >= 0)
      try {
        stage(null)
      } catch (e) {
        warn(errorText(e))
      }
  }
  $('#record').onclick = () => {
    try {
      commit()
    } catch (e) {
      warn(errorText(e))
    }
  }
  form.onsubmit = (e) => {
    e.preventDefault()
    try {
      if (dirty) commit()
      const d = new FormData(form)
      const text = (key: string) =>
        String(d.get(key) ?? '')
          .trim()
          .replace(/[\r\n]+/g, ' ')
      const source: Claim = {
        title: text('sourceTitle'),
        url: text('sourceURL'),
        claim: text('claim'),
        basis: text('type') as Claim['basis'],
      }
      const p: Proposal = {
        version: 1,
        action: 'layout',
        cityId: c.id,
        reason: text('reason'),
        previous: revision(planOf(c)),
        edits,
      }
      if (source.title || source.url || source.claim) p.source = source
      submit(p)
    } catch (e) {
      const message = $('#layout-error')
      message.textContent = errorText(e)
      message.scrollIntoView({ block: 'nearest' })
    }
  }
  reset()
}
