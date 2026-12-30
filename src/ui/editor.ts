import type { City, Proposal, Site, Claim, Point } from '../types'
import {
  span,
  siteLimit,
  canCover,
  roofMaterials,
  kinds,
  themes,
  basis,
  baysOf,
  levelsOf,
} from '../catalog.mjs'
import { applyProposal, parseProposal, revision } from '../validate.mjs'
import { issueBody, starterCity } from '../shared.mjs'
import {
  $,
  modal,
  openModal,
  errorText,
  head,
  esc,
  repo,
  cite,
  icon,
  downloadJson,
  copy,
  status,
} from './base'
import { taskFor } from './task'
import { atlas } from './map'
import { editLayout, featureName } from './layout'
import './editor.css'

export type EditAction = 'new' | 'add' | 'edit'
export type EditorContext = {
  cities: City[]
  preview: (c: City, p: Proposal) => void
  discard: () => void
}
const labels = { new: '新建城市', add: '添加地标', edit: '修订地标', layout: '编辑城图' }
const draftKey = 'ancient-cities.proposal.v1'
const input = (
  label: string,
  name: string,
  value: unknown = '',
  placeholder = '',
  limit = 42,
  type = 'text',
  attr = '',
) =>
  `<label>${label}<input name="${name}" type="${type}" value="${esc(value)}" placeholder="${esc(placeholder)}" maxlength="${limit}" ${attr} required></label>`
const area = (label: string, name: string, value = '', placeholder = '', limit = 480) =>
  `<label>${label}<textarea name="${name}" rows="2" placeholder="${esc(placeholder)}" maxlength="${limit}" required>${esc(value)}</textarea></label>`
const options = (dict: Record<string, string>, value?: string) =>
  Object.entries(dict)
    .map(
      ([key, name]) =>
        `<option value="${esc(key)}" ${key === value ? 'selected' : ''}>${esc(name)}</option>`,
    )
    .join('')
const number = (
  label: string,
  name: string,
  value: number,
  min: number,
  max: number,
  step = 'any',
) => input(label, name, value, '', 12, 'number', `min="${min}" max="${max}" step="${step}"`)
const select = (label: string, name: string, dict: Record<string, string>, value?: string) =>
  `<label>${label}<select name="${name}">${options(dict, value)}</select></label>`
function row(ev?: Claim, chosen = false) {
  return `<fieldset class="reference">
 <div class="row-title"><strong>支持哪一项判断</strong><button class="text-btn" type="button" data-action="removeRef">移除此条</button></div>
 <div class="two source-fields">${select('依据', 'basis', Object.fromEntries(basis.map((b) => [b, b])), ev?.basis)}${input('来源标题或书目', 'sourceTitle', ev?.title, '注明作者、篇页或图号', 160)}</div>
 ${input('资料链接', 'sourceURL', ev?.url, 'https://…', 600, 'url')}
 ${area('可核对的内容', 'claim', ev?.claim, '用自己的话概述本条材料支持的结论', 360)}
 <label class="roof-source"><input name="roofSource" type="radio" ${chosen ? 'checked' : ''}>这条资料支持屋面用材</label></fieldset>`
}
const text = (data: FormData, key: string) =>
  String(data.get(key) ?? '')
    .trim()
    .replace(/[\r\n]+/g, ' ')
const uuid = () => Date.now().toString(36)
function moveView(old: Site, next: Site, limit: number) {
  if (!old.view) return
  if (old.kind !== next.kind || old.angle !== next.angle || old.size !== next.size) {
    delete next.view
    return
  }
  next.view = [...old.view]
  next.view[0] += next.at[0] - old.at[0]
  next.view[1] += next.at[1] - old.at[1]
  if (Math.abs(next.view[0]) > limit || Math.abs(next.view[1]) > limit) delete next.view
}
function getStored() {
  try {
    return localStorage.getItem(draftKey)
  } catch {
    return null
  }
}
export class Editor {
  private c!: City
  private site?: Site
  private current?: Proposal
  private mode: EditAction = 'add'
  private selected?: Site
  private extend?: Proposal
  constructor(public ctx: EditorContext) {}
  open(c: City, s?: Site, mode?: EditAction) {
    this.c = c
    this.extend = undefined
    this.site = s ?? c.sites[0]
    if (mode) {
      this.form(mode)
      return
    }
    openModal(`${head('开放协作　/　' + c.name, '参与共建')}
   <div class="body choices">
   <p>可以从一条考订开始。先在这里查看效果，再决定是否提交给社区。</p>
   <button data-action="changeSite">${icon('edit', 23)}<div><strong>完善已有地标</strong><span>补充史料，修正位置或建筑形制</span></div>${icon('next')}</button>
   <button data-action="addSite">${icon('addPin', 23)}<div><strong>给${esc(c.name)}添加地标</strong><span>标出门、桥、塔或一处遗迹</span></div>${icon('next')}</button>
   <button data-action="editLayout">${icon('layers', 23)}<div><strong>编辑${esc(c.name)}城图</strong><span>绘制街坊、水系和城墙，调整行人和舟船路线</span></div>${icon('next')}</button>
   <button data-action="newCity">${icon('map', 23)}<div><strong>共建一座新城</strong><span>选择风貌，从首个有依据的地标开始</span></div>${icon('next')}</button>
   <div class="row-title"><button class="text-btn" data-action="loadFile">${icon('open')}导入提案</button>
    ${getStored() ? `<button class="text-btn" data-action="loadLast">${icon('undo')}最近的提案</button>` : ''}
    ${cite(repo + '/blob/main/CONTRIBUTING.md', '贡献指南')}</div>
    <details class="task-copy"><summary>用 AI 辅助考订「${esc(this.site.name)}」</summary>
    <p class="fine">复制含地标 ID、当前判断、材料和修改规范的任务，交给你使用的助手。这里不会调用模型或上传数据。提交前请逐条核实出处。</p>
    <button class="line-btn" data-action="copyTask">${icon('copy', 16)}复制考订任务</button></details>
   <input hidden type="file" accept="application/json,.json,.md,.txt" id="upload-file">
   <p class="warning" role="alert"></p>
   <p class="fine">欢迎直接提交 ${cite(repo + '/issues/new/choose', '考据线索')}，或在 GitHub 发起 Pull Request。城市数据使用 CC BY 4.0。</p></div>`)
    $('#upload-file').addEventListener('change', async (e) => {
      try {
        const file = (e.target as HTMLInputElement).files?.[0]
        if (!file) return
        if (file.size > 160000) throw Error('请选择小于 160 KB 的提案文件')
        this.preview(parseProposal(await file.text()))
      } catch (err) {
        this.warn(errorText(err))
      }
    })
  }
  private warn(message: string) {
    const node = modal.querySelector('.warning')
    if (node) {
      node.textContent = message
      node.scrollIntoView({ block: 'nearest' })
    } else status(message)
  }
  private form(mode: EditAction, proposal?: Proposal) {
    this.mode = mode
    const isNew = mode === 'new',
      edit = mode === 'edit'
    const old = proposal?.city,
      s = old?.sites[0] ?? proposal?.site ?? (edit ? this.site : undefined)
    this.selected = s
    const limit = siteLimit(isNew ? old : this.c),
      half = span(isNew ? old : this.c)
    const id = s?.id ?? 'site-' + uuid()
    const at = s?.at ?? (isNew ? [0, 0] : [45, -45])
    const kind = s?.kind ?? 'hall'
    const theme = old?.theme ?? (isNew ? 'tang' : this.c.theme)
    const cityLinks = Object.fromEntries(this.c.sites.map((f) => [f.id, f.name]))
    openModal(
      `${head('社区提案　/　' + (isNew ? '新增城市' : this.c.name), labels[mode])}
   <form id="builder">
    <div class="formcols"><div>
    ${
      isNew
        ? `<div class="two">${input('古城名', 'cityName', old?.name, '例如 洛阳', 18)}${input('朝代', 'era', old?.era, '例如 隋', 14)}</div>
    <div class="two">${input('城市 ID', 'cityId', old?.id, '例如 sui-luoyang')}${select('布局起点', 'theme', themes, theme)}</div>
    ${input('年代范围', 'period', old?.period, '说明复原时期', 68)}
    ${input('城市短句', 'summary', old?.summary, '用一句话概括城中景象', 64)}
    ${area('城市简介', 'intro', old?.intro, '说明城市布局和可能的时代差异', 600)}<h3>首个地标</h3>`
        : ''
    }
    ${edit ? select('选定地标', 'original', cityLinks, s?.id) : ''}
    <div class="two">${input('地标名称', 'name', s?.name, '地标的历史名称', 32)}${select('建筑类型', 'kind', kinds, kind)}</div>
    ${edit ? '' : input('地标 ID', 'id', id, '英文小写字母、数字、短横线')}
    ${area('地标介绍', 'text', s?.text, '它与这座城市有何关系？')}
    ${area('推演与存疑', 'uncertain', s?.uncertain, '说明模型中缺乏直接证据的地方', 360)}
    </div><div>
    <strong>在城图上点选位置</strong>
    <div id="map-edit"></div>
    <p class="fine">上北下南。城中心为原点，向东 X 增大，向南 Z 增大。此处是示意布局。</p>
    <div class="two">${number('横坐标 X', 'x', at[0], -limit, limit)}${number('纵坐标 Z', 'z', at[1], -limit, limit)}</div>
    <div class="two">${number('建筑缩放', 'size', s?.size ?? 1, 0.3, 2)}${number('朝向角度', 'angle', s?.angle ?? 0, -360, 360)}</div>
    <div class="two" id="specific"></div>
    <div id="roof-choice">${select('屋面用材', 'roof', { '': '未考定 · 灰瓦示意', ...roofMaterials }, s?.roof?.material)}
     <p class="fine">如有用材依据，请在相应的资料下勾选。推演范围请写进「推演与存疑」。</p></div>
    </div></div>
    <h3>资料出处</h3>
    <div id="references">${s ? s.evidence.map((r, i) => row(r, i + 1 === s.roof?.evidence)).join('') : row()}</div>
    <button type="button" class="text-btn" data-action="addRef">${icon('plus')}补充另一条依据</button>
    ${area('本次贡献说明', 'reason', proposal?.reason, '说明做了什么、为什么这样修改', 350)}
    <p class="warning" role="alert"></p>
    <div class="form-footer"><span class="fine">预览只在本机生成</span><button type="button" class="quiet" data-action="close">取消</button><button type="submit" class="primary">${icon('eye')}预览提案</button></div>
   </form>`,
      'wide editor',
    )
    const form = $<HTMLFormElement>('#builder')
    const control = (name: string) => form.elements.namedItem(name) as HTMLInputElement
    const pos = (): Point => [+control('x').value, +control('z').value]
    const draw = () => {
      const c = isNew
        ? {
            ...this.c,
            extent: old?.extent,
            theme: control('theme').value as City['theme'],
            plan: old?.plan,
            sites: old?.sites.slice(1) ?? [],
          }
        : this.c
      $('#map-edit').innerHTML = atlas(c, 'edit', pos().map((v) => Number(v) || 0) as Point)
    }
    draw()
    if (isNew) control('theme').onchange = draw
    control('x').oninput = draw
    control('z').oninput = draw
    $('#map-edit').onclick = (e) => {
      const r = $('#map-edit svg').getBoundingClientRect()
      const value = (n: number) =>
        String(Math.max(-limit, Math.min(limit, Math.round((2 * n - 1) * half))))
      control('x').value = value((e.clientX - r.left) / r.width)
      control('z').value = value((e.clientY - r.top) / r.height)
      draw()
    }
    const params = () => {
      const type = control('kind').value,
        levels = (type === s?.kind ? s.levels : undefined) ?? levelsOf(type),
        bays = (type === s?.kind ? s.bays : undefined) ?? baysOf(type)
      $('#roof-choice').hidden = !canCover(type)
      const reflect = () =>
        form.classList.toggle('roof-selected', canCover(type) && !!control('roof').value)
      control('roof').onchange = reflect
      reflect()
      $('#specific').innerHTML =
        (levels
          ? number(
              ['hall', 'gate', 'palace'].includes(type) ? '檐数' : '层数',
              'levels',
              levels,
              1,
              ['hall', 'gate', 'palace'].includes(type) ? 2 : 15,
              '1',
            )
          : '') +
        (bays ? number('开间数', 'bays', bays, 1, 15, '1') : '') +
        (type === 'gate'
          ? number('门道数', 'passages', type === s?.kind ? (s.passages ?? 3) : 3, 1, 7, '1')
          : '')
    }
    params()
    control('kind').onchange = params
    if (edit)
      control('original').onchange = () => {
        this.site = this.c.sites.find((s) => s.id === control('original').value)!
        this.form(mode)
      }
    form.onsubmit = (e) => {
      e.preventDefault()
      try {
        this.preview(this.serialize(form))
      } catch (err) {
        this.warn(errorText(err))
      }
    }
  }
  private serialize(form: HTMLFormElement): Proposal {
    const d = new FormData(form),
      read = (name: string) => text(d, name)
    const mode = this.mode,
      old = mode === 'edit' ? this.site : undefined
    const refs: Claim[] = d.getAll('basis').map((b, i) => ({
      basis: b as Claim['basis'],
      claim: String(d.getAll('claim')[i])
        .replace(/[\r\n]+/g, ' ')
        .trim(),
      title: String(d.getAll('sourceTitle')[i]).trim(),
      url: String(d.getAll('sourceURL')[i]).trim(),
    }))
    const site: Site = {
      ...this.selected,
      id: old?.id ?? read('id'),
      kind: read('kind') as Site['kind'],
      name: read('name'),
      text: read('text'),
      uncertain: read('uncertain'),
      evidence: refs,
      at: [+read('x'), +read('z')],
    }
    for (const key of ['levels', 'bays', 'passages', 'size', 'angle'] as const) {
      const fallback = {
        levels: levelsOf(site.kind),
        bays: baysOf(site.kind),
        passages: 3,
        size: 1,
        angle: 0,
      }[key]
      if (d.has(key) && (+read(key) !== fallback || old?.[key] !== undefined))
        site[key] = +read(key)
      else delete site[key]
    }
    if (canCover(site.kind) && read('roof')) {
      const rows = Array.from(form.querySelectorAll<HTMLInputElement>('input[name=roofSource]'))
      const evidence = rows.findIndex((r) => r.checked) + 1
      site.roof = { material: read('roof') as NonNullable<Site['roof']>['material'], evidence }
    } else delete site.roof
    if (this.selected && this.selected.kind !== site.kind) delete site.approach
    if (this.selected) moveView(this.selected, site, siteLimit(this.c))
    const p: Proposal = {
      version: 1,
      action: mode,
      cityId: mode === 'new' ? read('cityId') : this.c.id,
      reason: read('reason'),
    }
    if (mode === 'new') {
      const previous = this.current?.city
      const c = starterCity({
        id: p.cityId,
        name: read('cityName'),
        era: read('era'),
        period: read('period'),
        theme: read('theme'),
        summary: read('summary'),
        intro: read('intro'),
        site,
      }) as City
      p.city =
        previous && this.selected === previous.sites[0]
          ? { ...previous, ...c, sites: [site, ...previous.sites.slice(1)] }
          : c
    } else {
      p.site = site
      if (old) p.previous = revision(old)
    }
    return p
  }
  private preview(p: Proposal) {
    if (this.extend?.city && (p.action === 'layout' || p.action === 'add')) {
      const city = applyProposal([this.extend.city], p)
      const combined = { ...this.extend, city }
      this.extend = undefined
      this.preview(combined)
      return
    }
    const updated = applyProposal(this.ctx.cities, p)
    if (p.action !== 'new') {
      this.c = this.ctx.cities.find((c) => c.id === p.cityId)!
      this.site = this.c.sites.find((s) => s.id === p.site?.id)
    }
    this.current = p
    try {
      localStorage.setItem(draftKey, JSON.stringify(p))
    } catch {}
    this.ctx.preview(updated, p)
  }
  resume() {
    this.extend = undefined
    if (!this.current) return
    if (this.current.action === 'layout') editLayout(this.c, this.current, (p) => this.preview(p))
    else this.form(this.current.action, this.current)
  }
  private changes(p: Proposal) {
    let html = ''
    if (p.action === 'layout') {
      html = p
        .edits!.map(
          (e) =>
            `<li>${esc(e.value ? featureName(e.value) : '删除')} · ${{ ways: '道路水系', zones: '分区', lakes: '湖泊', routes: '活动路线' }[e.layer]} 第 ${e.index + 1} 项</li>`,
        )
        .join('')
      if (p.source)
        html += `<li>${esc(p.source.claim)} · ${cite(p.source.url, p.source.title)}</li>`
    } else if (p.city) {
      const c = p.city
      html = `<li>${esc(c.period)}　·　${esc(c.intro)}</li><li>${c.sites.length} 处地标　${esc(c.sites.map((s) => s.name).join('、'))}</li>
      <li>${c.plan ? c.plan.ways.length + ' 条线、' + c.plan.zones.length + ' 个分区、' + c.plan.lakes.length + ' 处湖泊' : '默认示意布局'}</li>`
    } else if (p.site) {
      const s = p.site
      const old = p.action === 'edit' ? this.c.sites.find((o) => o.id === s.id) : undefined
      const labels = {
        name: '名称',
        at: '坐标',
        kind: '类型',
        text: '地标介绍',
        uncertain: '推演与存疑',
        evidence: '资料出处',
        angle: '朝向',
        size: '缩放',
        levels: '层数',
        bays: '开间',
        passages: '门道数',
        roof: '屋面材料与依据',
        view: '取景位置',
        approach: '步行起点',
      }
      for (const [label, title] of Object.entries(labels)) {
        const key = label as keyof typeof labels
        const format = (v: Site) =>
          key === 'roof'
            ? v.roof
              ? roofMaterials[v.roof.material] + ' · 依据 ' + v.roof.evidence
              : '未考定'
            : key === 'kind'
              ? kinds[v.kind]
              : key === 'evidence'
                ? v.evidence.map((e) => e.title + ' · ' + e.claim + ' ' + e.url).join(' / ')
                : String(v[key] ?? '默认')
        const next = format(s),
          prev = old && format(old)
        if (prev !== next && (s[key] != null || old?.[key] != null))
          html += `<li><strong>${title}</strong>${old ? '<del>' + esc(prev) + '</del>' : ''}<span>${esc(next)}</span></li>`
      }
    }
    return `<details class="change-list" open><summary>核对改动</summary><ul>${html}</ul></details>`
  }
  send() {
    const p = this.current!
    const title =
      '[' +
      labels[p.action] +
      '] ' +
      (p.city?.name ?? this.c.name + (p.site ? ' · ' + p.site.name : ''))
    const body = issueBody(p, true)
    this.extend = undefined
    const link = repo + '/issues/new?title=' + encodeURIComponent(title)
    const full = link + '&body=' + encodeURIComponent(body)
    const long = full.length > 7350
    openModal(`${head('社区审核　/　' + labels[p.action], '提交提案')}<div class="body">
  <h3>${esc(title)}</h3><p>${esc(p.reason)}</p>
  ${this.changes(p)}
  <p class="note">当前提案只保存在本机。打开 GitHub 后，请核对内容并亲自点击创建 Issue。维护者审核合并后才会更新公开城图。</p>
  ${long ? '<p>内容较长，请先复制提案，再粘贴到 GitHub 的正文框。</p>' : ''}
  <div class="panel-actions"><button class="line-btn" data-action="export">${icon('download')}下载 JSON</button><button class="line-btn" data-action="copyProposal">${icon('copy')}复制提案</button></div>
  <label class="consent"><input type="checkbox" id="consent"><span>我确认有权提交自己的描述和数据，同意按 CC BY 4.0 发布。</span></label>
  <a class="primary github-submit" id="issue" aria-disabled="true" target="_blank" rel="noopener noreferrer">前往 GitHub 提交 ${icon('outside')}</a>
  <p class="fine">也可直接提交 ${cite(repo + '/blob/main/CONTRIBUTING.md', 'Pull Request')}。下载和复制不会发送任何内容。</p>
  <p class="warning" role="status"></p>
  </div>`)
    const box = $<HTMLInputElement>('#consent'),
      a = $<HTMLAnchorElement>('#issue')
    box.onchange = () => {
      if (box.checked) a.href = long ? link : full
      else a.removeAttribute('href')
      a.setAttribute('aria-disabled', String(!box.checked))
    }
  }
  action(action: string) {
    switch (action) {
      case 'editLayout':
        editLayout(this.c, undefined, (p) => this.preview(p))
        break
      case 'extendMap':
      case 'extendSite':
        if (!this.current?.city) break
        this.extend = this.current
        this.c = this.current.city
        this.site = this.c.sites[0]
        if (action === 'extendMap') editLayout(this.c, undefined, (p) => this.preview(p))
        else this.form('add')
        break
      case 'copyTask':
        copy(taskFor(this.c, this.site!))
        break
      case 'changeSite':
        this.form('edit')
        break
      case 'addSite':
        this.form('add')
        break
      case 'newCity':
        this.form('new')
        break
      case 'loadLast':
        try {
          this.preview(parseProposal(getStored()))
        } catch (err) {
          this.warn(errorText(err))
        }
        break
      case 'loadFile':
        $('#upload-file').click()
        break
      case 'addRef':
        if ($('#references').children.length < 10)
          $('#references').insertAdjacentHTML('beforeend', row())
        else this.warn('单个地标至多引用 10 条依据。')
        break
      case 'export':
        downloadJson(this.current!, 'proposal-' + this.current!.cityId)
        break
      case 'copyProposal':
        copy(issueBody(this.current!, $<HTMLInputElement>('#consent').checked))
        break
      default:
        return false
    }
    return true
  }
}
document.addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest('[data-action=removeRef]')
  if (!b) return
  if ($('#references').children.length > 1) b.closest('fieldset')?.remove()
  else $('.warning').textContent = '请至少保留一条资料依据。'
})
