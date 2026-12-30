import { header, proposalBar } from './ui/chrome'
import { Viewer } from './scene/viewer'
import { Navigation, sitePose, labelHeight } from './scene/navigation'
import { cities } from './cities'
import type { City, Site, Proposal, Pose } from './types'
import { Vector3 } from 'three'
import {
  $,
  icon,
  esc,
  openModal,
  head,
  status,
  modal,
  copy,
  downloadJson,
  errorText,
  type SymbolName,
} from './ui/base'
import { atlas } from './ui/map'
import { openAtlas, showPanel, about, help } from './ui/articles'
import { Editor } from './ui/editor'
import { mapFocus } from './ui/layout'

const canvas = $<HTMLCanvasElement>('#world'),
  stage = $('#stage')
const query = new URLSearchParams(location.search)
let city = cities.find((c) => c.id === query.get('city')) ?? cities[0]
let current: Site | undefined
let showLabels = true
let detailed = query.get('view') !== 'landmarks'
let draft: Proposal | undefined
let lastPublished = city
let tour: { index: number; swap: number; paused: boolean; remaining: number } | undefined
let v: Viewer
let nav: Navigation
let last = 0,
  dark = false,
  lastLabel = 0
let pins: { el: HTMLElement; s: Site; pos: Vector3 }[] = []
const panel = $('#panel')
const editor = new Editor({ cities, preview, discard })
const reduce = matchMedia('(prefers-reduced-motion:reduce)')
function urlFor(c: City, s?: Site) {
  const u = new URL(location.href)
  u.hash = ''
  u.search = ''
  u.searchParams.set('city', c.id)
  if (!detailed) u.searchParams.set('view', 'landmarks')
  if (s) u.searchParams.set('site', s.id)
  return u
}
function showTitle() {
  document.title = city.era + ' · ' + city.name + (current ? ' · ' + current.name : '') + '｜城阙志'
  if (!draft) history.replaceState(null, '', urlFor(city, current))
}
function pinsForCity() {
  const labels = $('#labels')
  labels.innerHTML = city.sites
    .map((s) => `<button class="pin" data-go="${s.id}"><span>${esc(s.name)}</span><b></b></button>`)
    .join('')
  pins = Array.from(labels.children).map((el, i) => {
    const s = city.sites[i]
    return { s, el: el as HTMLElement, pos: new Vector3(s.at[0], labelHeight(s), s.at[1]) }
  })
}
function project() {
  const w = canvas.clientWidth,
    h = canvas.clientHeight,
    show = showLabels && !tour && nav.mode !== 'walk'
  $('#labels').hidden = !show
  if (show) {
    const occupied: number[][] = []
    const sorted = pins
      .map((p) => ({ ...p, d: p.pos.distanceTo(v.camera.position) }))
      .sort((a, b) => (a.s === current ? -1 : b.s === current ? 1 : a.d - b.d))
    for (const { s, el, pos, d } of sorted) {
      const q = pos.clone().project(v.camera)
      const X = Math.round((q.x + 1) * 0.5 * w),
        Y = Math.round((1 - q.y) * 0.5 * h)
      const bw = s.name.length * 15 + 44
      const hide =
        q.z > 1 ||
        q.z < 0 ||
        X < bw * 0.5 + 8 ||
        X > w - bw * 0.5 - 12 ||
        Y < 85 ||
        Y > h - 100 ||
        occupied.length >= (w < 600 ? 3 : 6) ||
        occupied.some(
          ([x, y, width]) => Math.abs(x - X) < (width + bw) * 0.5 && Math.abs(y - Y) < 67,
        ) ||
        d > Math.max(v.pose[3] * 2.8, 285) ||
        (!panel.hidden && w >= 760 && X > w - 430)
      el.hidden = hide
      if (!hide) {
        el.style.transform = 'translate(-50%, -100%) translate(' + X + 'px,' + Y + 'px)'
        el.classList.toggle('current', current === s)
        occupied.push([X, Y, bw])
      }
    }
  }
  const [x, z, , , angle] = v.pose
  const fov = document.getElementById('fov')
  if (fov) fov.setAttribute('transform', `translate(${x} ${z}) rotate(${-angle})`)
  const compass = $<HTMLElement>('.compass svg')
  compass.style.transform = 'rotate(' + angle + 'deg)'
}
function isMobile() {
  return innerWidth <= 760
}
function closePanel() {
  panel.hidden = true
  panel.innerHTML = ''
  stage.classList.remove('expanded')
  v.camera.clearViewOffset()
  v.camera.aspect = canvas.clientWidth / canvas.clientHeight
  v.camera.updateProjectionMatrix()
}
function offset() {
  if (panel.hidden) {
    closePanel()
    return
  }
  const w = canvas.clientWidth,
    h = canvas.clientHeight
  if (!isMobile()) v.camera.setViewOffset(w, h, Math.min(w * 0.18, 207), 0, w, h)
  else v.camera.setViewOffset(w, h, 0, h * 0.207, w, h)
}
function openPanel(s?: Site) {
  if (nav.mode === 'walk') nav.leaveWalk()
  stopTour()
  current = s
  showPanel(city, s)
  stage.classList.add('expanded')
  offset()
  showTitle()
  if (s) nav.fly(sitePose(s), 940)
}
function stopTour() {
  if (!tour) return
  tour = undefined
  nav.drift = 0
  dock()
}
function pauseTour() {
  if (!tour) return
  if (!tour.paused) {
    tour.remaining = Math.max(0, tour.swap - performance.now())
    nav.drift = 0
  } else {
    tour.swap = performance.now() + tour.remaining
    nav.drift = reduce.matches ? 0 : 1.6
  }
  tour.paused = !tour.paused
  dock()
}
function visit(i: number) {
  const n = city.sites.length
  i = (i + n) % n
  current = city.sites[i]
  closePanel()
  nav.fly(sitePose(current), 1740)
  tour = { index: i, swap: performance.now() + 9500, paused: false, remaining: 9500 }
  nav.drift = reduce.matches ? 0 : 1.6
  dock()
  showTitle()
}
function dock() {
  const walk = nav.mode === 'walk'
  stage.classList.toggle('walking', walk)
  stage.classList.toggle('touring', !!tour)
  $('#walkHint').hidden = !walk
  $('#joystick').hidden = !walk
  const item = (id: string, glyph: SymbolName, title: string) =>
    `<button data-action="${id}">${icon(glyph, 19)}<span>${title}</span></button>`
  $('#dock').innerHTML = tour
    ? `<div id="tour-text"><small>${String(tour.index + 1).padStart(2, '0')} / ${city.sites.length}　${esc(city.name)}</small><button data-go="${current!.id}">${esc(current!.name)} ${icon('next', 17)}</button><p>${esc(current!.text)}</p></div>
 <div class="dockline">${item('prev', 'prev', '上一处')}${item('pause', tour.paused ? 'play' : 'pause', tour.paused ? '继续' : '暂停')}${item('next', 'next', '下一处')}${item('stop', 'x', '结束')}</div>`
    : walk
      ? `<div class="dockline">${item('atlas', 'map', '城图')}${item('walk', 'x', '退出步行')}</div>`
      : `<div class="dockline">${item('list', 'book', '地标册')}${item('atlas', 'map', '城图')}${item('walk', 'walk', '步行')}${item('tour', 'play', '导览')}</div>`
}
function showCity(c: City, site?: string) {
  closePanel()
  stopTour()
  nav.leaveWalk(false)
  nav.clearKeys()
  nav.animation = undefined
  city = c
  current = city.sites.find((f) => f.id === site)
  v.load(c)
  v.setDetail(detailed)
  nav.fly(city.home, 0)
  header(cities, city, draft)
  pinsForCity()
  dock()
  $('#caption').innerHTML =
    `<div class="chapter"><span>${esc(city.era)}</span>${esc(city.period.replace(/^(唐代|北宋|南宋|明清格局) · /, ''))}</div>
 <h1>${esc(city.name)}</h1>
 <button data-action="list" aria-label="阅读${esc(city.name)}城志">${esc(city.summary)} ${icon('right', 17)}</button>`
  $('#atlas').innerHTML = atlas(city, 'mini') + `<span>城图 ${icon('expand', 11)}</span>`
  if (current) openPanel(current)
  if (!v.renderer.domElement.isConnected) return
  showTitle()
}
function preview(c: City, proposal: Proposal) {
  if (!draft) lastPublished = city
  draft = proposal
  modal.close()
  stage.classList.add('draft')
  proposalBar(proposal)
  showCity(c)
  if (proposal.action === 'layout') {
    const added = proposal.edits?.at(-1)?.value
    if (!added) {
      nav.planView()
      return
    }
    const { x, z, span } = mapFocus(added)
    nav.fly([x, z, 3, Math.min(1390, Math.max(119, span * 1.59)), 18, 55], 770)
    return
  }
  const s = c.sites.find((s) => s.id === proposal.site?.id) ?? c.sites.at(-1)!
  current = s
  nav.fly(sitePose(s), 700)
}
function discard() {
  if (!draft) return
  draft = undefined
  $('#proposal-bar').hidden = true
  stage.classList.remove('draft')
  showCity(lastPublished)
}
function action(key: string) {
  if (editor.action(key)) return
  if (key === 'close') {
    if (modal.open) modal.close()
    else closePanel()
    return
  }
  switch (key) {
    case 'layers': {
      openModal(
        head('复原说明', '切换图层') +
          `<div class="body choices">
       <button data-action="scene">${icon('art', 24)}<div><strong>街市演绎 ${detailed ? ' · 当前' : ''}</strong><span>查看完整街坊、人物、船只与景物。这些细节用于表现城市生活。</span></div>${icon('next')}</button>
       <button data-action="landmarks">${icon('place', 24)}<div><strong>地标复原 ${!detailed ? ' · 当前' : ''}</strong><span>隐藏批量生成的街坊和活动，比较地标、道路、水系和城墙的关系。各处形制仍有推演。</span></div>${icon('next')}</button>
       ${draft ? '' : `<button data-action="evidence">${icon('book', 24)}<div><strong>史料城图</strong><span>按考古、文献、研究或遗存筛选依据，逐处查阅判断与疑问。</span></div>${icon('next')}</button>`}
       <p class="fine">各图层均为压缩的布局示意。直接点击地标查看来源。</p></div>`,
      )
      break
    }
    case 'evidence': {
      if (draft) {
        status('退出本地提案后即可打开史料城图')
        break
      }
      const u = urlFor(city, current)
      u.searchParams.set('view', 'evidence')
      location.href = u.href
      break
    }
    case 'scene':
    case 'landmarks': {
      modal.close()
      detailed = key === 'scene'
      v.setDetail(detailed)
      tool('layers', detailed ? 'layers' : 'place', detailed ? '切换图层' : '地标复原 · 切换图层')
      showTitle()
      status(detailed ? '街市演绎' : '地标复原 · 已隐藏批量生成的街坊和活动')
      break
    }
    case 'about':
      about()
      break
    case 'cities':
      openModal(
        head('城市目录', '更多城市') +
          `<div class="body">${cities.map((c) => `<button class="entry" data-city="${c.id}">${esc(c.era)}　${esc(c.name)} ${icon('next')}</button>`).join('')}</div>`,
      )
      break
    case 'help':
      help()
      break
    case 'overview':
      modal.close()
      stopTour()
      closePanel()
      nav.planView()
      break
    case 'home':
      stopTour()
      closePanel()
      current = undefined
      showTitle()
      nav.fly(city.home)
      break
    case 'north':
      nav.interrupt()
      nav.fly([...v.pose.slice(0, 4), 0, v.pose[5]] as Pose, 585, false)
      break
    case 'in':
    case 'out':
      nav.interrupt()
      nav.fly(
        v.pose.map((n, i) =>
          i === 3 ? Math.max(9, Math.min(1620, n * (key === 'in' ? 0.68 : 1.47))) : n,
        ) as Pose,
        270,
        false,
      )
      break
    case 'night':
      dark = !dark
      stage.classList.toggle('dark', dark)
      tool('night', dark ? 'sun' : 'moon', dark ? '日景' : '掌灯')
      break
    case 'full':
      if (document.fullscreenElement)
        document.exitFullscreen().catch(() => status('当前浏览器无法退出全屏'))
      else if (document.documentElement.requestFullscreen)
        document.documentElement.requestFullscreen().catch(() => status('当前浏览器不支持全屏'))
      else document.body.classList.toggle('immersive')
      break
    case 'pin':
      showLabels = !showLabels
      tool('pin', showLabels ? 'pin' : 'unpin', showLabels ? '隐藏地标名' : '显示地标名')
      break
    case 'atlas':
      openAtlas(city)
      break
    case 'list':
      openPanel()
      break
    case 'share':
      if (draft) status('本地提案请通过「提交方式」分享')
      else copy(urlFor(city, current).href)
      break
    case 'download':
      downloadJson(city, city.id)
      break
    case 'contribute':
    case 'edit':
    case 'add':
      if (draft) editor.resume()
      else editor.open(city, current, key === 'edit' ? 'edit' : key === 'add' ? 'add' : undefined)
      break
    case 'walk':
      closePanel()
      stopTour()
      if (nav.mode === 'walk') nav.leaveWalk()
      else {
        if (!detailed) {
          detailed = true
          v.setDetail(true)
          tool('layers', 'layers', '切换图层')
          showTitle()
        }
        nav.enterWalk(current)
      }
      break
    case 'tour':
      visit(
        Math.max(
          0,
          city.sites.findIndex((s) => s === current),
        ),
      )
      break
    case 'pause':
      pauseTour()
      break
    case 'stop':
      nav.animation = undefined
      stopTour()
      break
    case 'prev':
    case 'next': {
      const i = city.sites.findIndex((s) => s === current) + (key === 'prev' ? -1 : 1)
      if (tour) visit(i)
      else openPanel(city.sites[(i + city.sites.length) % city.sites.length])
      break
    }
    case 'resume':
      editor.resume()
      break
    case 'send':
      editor.send()
      break
    case 'discard':
      discard()
      break
  }
}
function tool(action: string, glyph: SymbolName, label: string) {
  const el = $<HTMLButtonElement>('[data-action="' + action + '"]')
  el.title = label
  el.setAttribute('aria-label', label)
  el.innerHTML = icon(glyph, 19)
}
function events() {
  document
    .querySelectorAll<HTMLElement>('[data-icon]')
    .forEach((el) => (el.innerHTML = icon(el.dataset.icon as SymbolName, 19)))
  nav.onMode = dock
  nav.onPick = (id) => openPanel(city.sites.find((s) => s.id === id))
  nav.onInput = () => {
    if (tour && !tour.paused) pauseTour()
  }
  document.addEventListener('click', (ev) => {
    const el = (ev.target as Element).closest<HTMLElement>('[data-action],[data-go],[data-city]')
    if (!el) return
    if (el.dataset.action) action(el.dataset.action)
    else if (el.dataset.go) {
      modal.close()
      nav.onPick(el.dataset.go)
    } else if (el.dataset.city && !draft) {
      modal.close()
      showCity(cities.find((c) => c.id === el.dataset.city)!)
    }
  })
  modal.addEventListener('click', (e) => {
    if (e.target !== modal) return
    const box = modal.getBoundingClientRect()
    if (
      e.clientX < box.left ||
      e.clientY < box.top ||
      e.clientX > box.right ||
      e.clientY > box.bottom
    )
      modal.close()
  })
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !modal.open) {
      if (!panel.hidden) closePanel()
      else if (tour) stopTour()
      else if (nav.mode === 'walk') nav.leaveWalk()
    } else if (
      (e.key === 'Enter' || e.key === ' ') &&
      e.target instanceof SVGElement &&
      e.target.dataset.go
    ) {
      e.preventDefault()
      modal.close()
      nav.onPick(e.target.dataset.go)
    }
  })
  window.addEventListener('resize', () => {
    v.resize()
    offset()
  })
  document.addEventListener('fullscreenchange', () =>
    tool(
      'full',
      document.fullscreenElement ? 'shrink' : 'expand',
      document.fullscreenElement ? '退出全屏' : '全屏',
    ),
  )
  const stick = $('#joystick')
  const move = (e: PointerEvent) => {
    const box = stick.getBoundingClientRect(),
      x = e.clientX - box.left - box.width / 2,
      y = e.clientY - box.top - box.height / 2,
      r = Math.max(34, Math.hypot(x, y))
    nav.joystick = [x / r, -y / r]
    ;(stick.firstElementChild as HTMLElement).style.transform =
      'translate(' + (x / r) * 32 + 'px,' + (y / r) * 32 + 'px)'
  }
  stick.addEventListener('pointerdown', (e) => {
    stick.setPointerCapture(e.pointerId)
    move(e)
  })
  stick.addEventListener('pointermove', (e) => {
    if (stick.hasPointerCapture(e.pointerId)) move(e)
  })
  stick.addEventListener('lostpointercapture', () => {
    nav.joystick = [0, 0]
    ;(stick.firstElementChild as HTMLElement).style.transform = ''
  })
}
function frame(now: number) {
  const dt = Math.min(0.07, (now - last) / 1000)
  last = now
  if (!modal.open) {
    if (tour && !tour.paused && now > tour.swap) visit(tour.index + 1)
    nav.update(now, dt)
  } else {
    if (tour && !tour.paused) tour.swap += dt * 1000
    nav.clearKeys()
  }
  if (now - lastLabel > 23) {
    project()
    lastLabel = now
  }
  v.lighting(dark ? 1 : 0, dt)
  v.draw(now)
  requestAnimationFrame(frame)
}
try {
  v = new Viewer(canvas)
  nav = new Navigation(v)
  events()
  showCity(city, query.get('site') ?? undefined)
  if (!detailed) tool('layers', 'place', '地标复原 · 切换图层')
  if (query.get('walk') === '1') action('walk')
  if (query.has('contribute'))
    editor.open(city, current, query.get('contribute') === 'new' ? 'new' : undefined)
  if (import.meta.env.DEV) Object.assign(window, { v, cs: cities, nav })
  canvas.addEventListener('webglcontextlost', (ev) => {
    ev.preventDefault()
    status('图形上下文丢失，正在恢复')
  })
  canvas.addEventListener('webglcontextrestored', () => {
    v.shadows()
    status('画面已恢复')
  })
  requestAnimationFrame((t) => {
    frame(t)
    $('#loading').hidden = true
  })
} catch (err) {
  console.error(err)
  $('#loading').innerHTML =
    `<h2>暂时无法显示三维场景</h2><p><a href="?view=evidence">进入史料城图</a>，也可以在支持 WebGL 2 的浏览器中开启硬件加速。</p><p>${esc(errorText(err))}</p><a href="https://github.com/ziyuant222/ancient-cities/tree/main/cities">阅读四城数据</a>`
}
