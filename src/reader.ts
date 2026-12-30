import { cities } from './cities'
import type { City, Proposal, Site } from './types'
import { rangeNote, basis, canCover, roofMaterials } from './catalog.mjs'
import { atlas } from './ui/map'
import { head, esc, icon, copy, downloadJson, modal, openModal, status, $ } from './ui/base'
import { about, info } from './ui/articles'
import { header, proposalBar } from './ui/chrome'
import { Editor } from './ui/editor'
import './reader.css'

const openRoof = '屋面待考'

export function reader(fallback: boolean) {
  const q = new URLSearchParams(location.search)
  let city = cities.find((c) => c.id === q.get('city')) ?? cities[0],
    current = city.sites.find((s) => s.id === q.get('site'))
  let published = city,
    previousSite = current,
    proposal: Proposal | undefined
  let filter = '',
    needle = ''
  const stage = $('#stage')
  stage.className = 'reader'
  stage.innerHTML = `<div id="proposal-bar" hidden></div><div id="status" role="status" hidden></div>
 <div class="library">
  <section class="sheet">
   <div class="sheet-top"><div><div class="eyebrow">城阙志　/　史料城图</div><h1 id="map-title"></h1></div>
   <button class="primary" id="three" data-action="enter">${icon('art')}三维游城</button></div>
   ${fallback ? '<p class="fine">当前设备未启用 WebGL 2，已切换为图文浏览。仍可查阅、下载或提交提案。</p>' : ''}
   <div class="map-plate"></div>
   <div class="reader-legend">北 ↑　　<span>城墙</span>　<span>水域</span>　<span>街坊</span>　<span>地标</span></div>
   <p class="fine"><span id="scale-note"></span>编号对应地标。</p>
  </section>
  <section class="shelf" aria-label="查阅依据">
   <div class="catalog-head">
    <div class="row-title"><h2>查阅依据</h2><button class="text-btn" data-action="download">${icon('download', 16)}城市数据</button></div>
    <label class="find-box">${icon('search', 19)}<input type="search" autocomplete="off" placeholder="搜索本城地标、判断或出处" aria-label="搜索本城史料"></label>
    <div class="filters">${['', ...basis, openRoof].map((b) => `<button data-filter="${b}">${b || '全部'}</button>`).join('')}</div>
    <div id="matches" aria-live="polite"></div>
   </div>
   <div id="items"></div>
  <div class="library-tools"><button class="line-btn" data-action="add">${icon('addPin')}添加地标</button>
  ${import.meta.env.PROD ? `<a download class="line-btn" href="./data/evidence.csv">${icon('download')}全部依据表</a>` : ''}</div>
  </section>
 </div>`
  document
    .querySelectorAll<HTMLElement>('[data-icon]')
    .forEach((el) => (el.innerHTML = icon(el.dataset.icon as Parameters<typeof icon>[0], 19)))
  const editor = new Editor({ cities, preview, discard })
  const input = $<HTMLInputElement>('.find-box input')
  function url(three = false, walk = false) {
    const u = new URL(location.href)
    u.hash = ''
    u.search = ''
    u.searchParams.set('city', city.id)
    if (!three) u.searchParams.set('view', 'evidence')
    if (!three && filter === openRoof) u.searchParams.set('roof', 'open')
    if (current) u.searchParams.set('site', current.id)
    if (walk) u.searchParams.set('walk', '1')
    return u
  }
  function sync() {
    document.title =
      city.era +
      ' · ' +
      city.name +
      '　' +
      (current ? current.name + ' · ' : '') +
      '史料城图｜城阙志'
    if (!proposal) history.replaceState(null, '', url())
    for (const marker of document.querySelectorAll<SVGElement>('.map-plate [data-go]')) {
      marker.classList.toggle('focused', marker.dataset.go === current?.id)
    }
  }
  function select(s?: Site) {
    current = s
    sync()
    if (!s) {
      modal.close()
      return
    }
    openModal(info(city, s))
    const walk = modal.querySelector<HTMLButtonElement>('[data-action=walk]')
    if (walk && (proposal || fallback)) walk.hidden = true
    if (!proposal && !fallback)
      modal
        .querySelector('.body')
        ?.insertAdjacentHTML(
          'afterbegin',
          `<button class="text-btn" data-action="enter">${icon('art')}查看三维复原</button>`,
        )
  }
  function showList() {
    const items: { s: Site; i: number; count: number; sample: string }[] = []
    for (const [i, s] of city.sites.entries()) {
      const match = (v: string) => v.toLowerCase().includes(needle)
      const siteMatch = match(
        [s.name, s.text, s.uncertain, s.roof ? roofMaterials[s.roof.material] : ''].join(' '),
      )
      const pending = filter === openRoof && canCover(s.kind) && !s.roof
      const sources = s.evidence.filter(
        (e) =>
          (!filter || pending || e.basis === filter) &&
          (siteMatch || match([e.title, e.claim].join(' '))),
      )
      const hidden = sources.length === 0
      const node = $<HTMLElement>('.map-plate [data-go="' + s.id + '"]')
      node.classList.toggle('muted', hidden)
      if (!hidden) items.push({ s, i, count: sources.length, sample: sources[0].claim })
    }
    for (const b of document.querySelectorAll<HTMLElement>('.filters button'))
      b.setAttribute('aria-pressed', String(b.dataset.filter === filter))
    $('#matches').textContent =
      filter === openRoof
        ? items.length
          ? `${items.length} 处屋面暂用灰瓦示意 · 打开地标可补充依据`
          : '当前筛选下没有待考屋面'
        : `${items.length} 处地标 · ${items.reduce((n, o) => n + o.count, 0)} 条地标依据`
    $('#items').innerHTML =
      items
        .map(
          ({ s, i, count, sample }) =>
            `<button class="source-row" data-go="${s.id}"><small>${String(i + 1).padStart(2, '0')}</small><div><strong>${esc(s.name)}</strong><span>${count} 条</span><p>${esc(sample)}</p></div>${icon('next', 18)}</button>`,
        )
        .join('') ||
      '<p class="empty">本城没有匹配的条目。<button class="text-btn" data-filter="">清空筛选</button></p>'
  }
  function showCity(c: City, s?: Site, initialFilter = '') {
    city = c
    current = s
    filter = initialFilter
    input.value = needle = ''
    header(cities, city, proposal)
    $('#three').hidden = !!proposal || fallback
    $('#scale-note').textContent = rangeNote(city)
    $('#map-title').textContent = city.era + ' · ' + city.name
    $('.map-plate').innerHTML = atlas(city, 'full')
    $('.shelf').scrollTop = 0
    stage.scrollTop = 0
    showList()
    sync()
    if (s) select(s)
  }
  function preview(c: City, p: Proposal) {
    if (!proposal) {
      published = city
      previousSite = current
    }
    modal.close()
    proposal = p
    stage.classList.add('draft')
    proposalBar(p)
    showCity(c)
    current = c.sites.find((s) => s.id === p.site?.id) ?? (p.city ? c.sites.at(-1) : undefined)
    sync()
  }
  function discard() {
    proposal = undefined
    $('#proposal-bar').hidden = true
    stage.classList.remove('draft')
    showCity(published, previousSite)
  }
  function act(key: string) {
    if (editor.action(key)) return
    const i = current ? city.sites.indexOf(current) : 0,
      n = city.sites.length
    switch (key) {
      case 'about':
        about()
        break
      case 'list':
      case 'close':
      case 'atlas':
        modal.close()
        if (current) select()
        break
      case 'next':
      case 'prev':
        select(city.sites[(i + n + (key === 'next' ? 1 : -1)) % n])
        break
      case 'walk':
      case 'enter':
        if (!proposal) location.href = url(true, key === 'walk').href
        break
      case 'share':
        if (proposal) status('请用「提交方式」分享草稿')
        else copy(url().href)
        break
      case 'download':
        downloadJson(city, city.id)
        break
      case 'cities':
        openModal(
          head('城市目录', '更多城市') +
            `<div class="body">${cities.map((c) => `<button class="entry" data-city="${c.id}">${esc(c.era)}　${esc(c.name)} ${icon('next')}</button>`).join('')}</div>`,
        )
        break
      case 'edit':
      case 'contribute':
      case 'add':
        if (proposal) editor.resume()
        else editor.open(city, current, key === 'edit' ? 'edit' : key === 'add' ? 'add' : undefined)
        break
      case 'discard':
        discard()
        break
      case 'resume':
        editor.resume()
        break
      case 'send':
        editor.send()
        break
    }
  }
  input.oninput = () => {
    needle = input.value.toLowerCase().trim()
    showList()
  }
  document.addEventListener('click', (e) => {
    const el = (e.target as Element).closest<HTMLElement>(
      '[data-action],[data-go],[data-filter],[data-city]',
    )
    if (!el) return
    const { go, action, city: id, filter: f } = el.dataset
    if (go) select(city.sites.find((s) => s.id === go))
    if (action) act(action)
    if (id && !proposal) {
      modal.close()
      showCity(cities.find((c) => c.id === id)!)
    }
    if (f !== undefined) {
      filter = f
      if (!f) needle = input.value = ''
      showList()
      sync()
    }
  })
  document.addEventListener('keydown', (e) => {
    if (
      (e.key === 'Enter' || e.key === ' ') &&
      e.target instanceof SVGElement &&
      e.target.dataset.go
    ) {
      e.preventDefault()
      const id = e.target.dataset.go
      select(city.sites.find((s) => s.id === id))
    }
  })
  modal.addEventListener('cancel', () => {
    if (current) {
      current = undefined
      sync()
    }
  })
  showCity(city, current, q.get('roof') === 'open' ? openRoof : '')
  if (q.has('contribute'))
    editor.open(city, current, q.get('contribute') === 'new' ? 'new' : undefined)
}
