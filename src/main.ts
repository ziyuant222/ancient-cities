import {
  header,
  proposalBar,
  mountSoundControls,
  updateSoundControls,
  setSoundPopover,
  soundPopoverOpen,
} from './ui/chrome'
import { Voices } from './scene/people/voices'
import { Soundscape } from './scene/audio/engine'
import type { SoundLayer } from './scene/audio/preferences'
import { Viewer } from './scene/viewer'
import { lens } from './scene/travel'
import { sequence, compose, type Shot } from './scene/tang/journey'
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
import { Instruments, setMenu, horseIcon, modeIcon } from './ui/hud'
import './hud.css'
import { openAtlas, showPanel, about, help } from './ui/articles'
import { Editor } from './ui/editor'
import { mapFocus } from './ui/layout'

const canvas = $<HTMLCanvasElement>('#world'),
  stage = $('#stage')
const query = new URLSearchParams(location.search)
let city = cities.find((c) => c.id === query.get('city')) ?? cities[0]
let current: Site | undefined
let showLabels = false
let detailed = query.get('view') !== 'landmarks'
let draft: Proposal | undefined
let lastPublished = city
let tour:
  | {
      index: number
      swap: number
      paused: boolean
      remaining: number
      shot?: Shot
      start?: number
      exchange?: boolean
    }
  | undefined
let v: Viewer
let nav: Navigation
let last = 0,
  dark = query.get('light') === 'night',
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
  if (tour?.shot) {
    u.searchParams.set('mode', 'cinema')
    u.searchParams.set('shot', tour.shot.id)
  } else if (nav?.overview) u.searchParams.set('mode', 'overview')
  else if (s) u.searchParams.set('site', s.id)
  else if (nav?.mounted && nav.departure) {
    u.searchParams.set('site', nav.departure.id)
    u.searchParams.set('mode', nav.mode)
  } else if (nav?.mode === 'horse' || nav?.mode === 'walk') u.searchParams.set('mode', nav.mode)
  if (dark) u.searchParams.set('light', 'night')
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
    return {
      s,
      el: el as HTMLElement,
      pos: new Vector3(s.at[0], labelHeight(s) + v.pen.ground.elevation(...s.at), s.at[1]),
    }
  })
}
function project() {
  const w = canvas.clientWidth,
    h = canvas.clientHeight,
    show = showLabels && !quiet && !tour && pause.hidden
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
  if (!quiet && pause.hidden)
    hud.update(nav, city, v.pose, tour?.shot ? !!tour.shot.night : dark, performance.now())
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
  clean(false)
  if (nav.mode !== 'vista') nav.leaveWalk()
  stopTour()
  current = s
  showPanel(city, s)
  stage.classList.add('expanded')
  offset()
  if (s) nav.fly(sitePose(s), 940)
  showTitle()
}
function lightControl(on: boolean) {
  stage.classList.toggle('dark', on)
  tool('night', on ? 'sun' : 'moon', on ? '日景' : '掌灯')
}
function stopTour() {
  if (!tour) return
  const cinema = !!tour.shot
  tour = undefined
  nav.drift = 0
  if (cinema) {
    v.film.focus.value = 0
    lens(v, 45, 0.45)
    nav.fly(current ? sitePose(current) : city.home, 0)
    v.lighting(dark ? 1 : 0, 2)
    lightControl(dark)
    showTitle()
  }
  dock()
}
function pauseTour() {
  if (!tour) return
  if (!tour.paused) {
    tour.remaining = Math.max(0, tour.swap - performance.now())
    nav.drift = 0
  } else {
    tour.swap = performance.now() + tour.remaining
    nav.drift = reduce.matches || tour.shot ? 0 : 1.6
  }
  tour.paused = !tour.paused
  dock()
}
function filmVisit(i = 0) {
  if (city.id !== 'changan' || draft) return
  if (modal.open) modal.close()
  clean(false)
  closePanel()
  if (!detailed) {
    detailed = true
    v.setDetail(true)
    tool('layers', 'layers', '切换图层')
  }
  nav.leaveWalk(false)
  nav.overview = false
  nav.clearKeys()
  nav.animation = undefined
  nav.drift = 0
  i = (i + sequence.length) % sequence.length
  const shot = sequence[i]
  current = city.sites.find((s) => s.id === shot.site)
  if (!current) {
    stopTour()
    return
  }
  const duration = shot.seconds * 1000
  const start = v.activity.cue(shot.id, shot.time, shot.seconds)
  tour = {
    index: i,
    swap: performance.now() + duration,
    paused: reduce.matches,
    remaining: duration,
    shot,
    start,
  }
  v.lighting(shot.night, 2)
  lightControl(!!shot.night)
  compose(v, shot, reduce.matches ? 0.5 : 0, true)
  dock()
  showTitle()
}
function visit(i: number) {
  if (tour?.shot) {
    const auto = !tour.paused,
      hidden = quiet
    filmVisit(i)
    if (auto && tour.paused) pauseTour()
    if (hidden) clean(true)
    return
  }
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
const hud = new Instruments()
const caption = $('#utterance')
const soundscape = new Soundscape({
  onError: (layer) => {
    if (layer === 'context') status('当前浏览器无法启用声音，画面不受影响')
    else if (layer === 'hoof' || layer.startsWith('amb-') || layer.startsWith('music-'))
      status('部分声音加载失败，已保留其余声音')
  },
})
const voices = new Voices(
  caption,
  () => {
    soundscape.setLayer('voice', false)
    syncSoundUi()
    status('街巷人声暂不可用，保留字幕')
  },
  () => soundscape.voiceHost,
)
soundscape.onChange = () => syncSoundUi()
function syncSoundUi() {
  const snap = soundscape.snapshot()
  const on = snap.master
  tool(
    'voices',
    on ? 'speaking' : 'silent',
    voices.waiting ? '正在载入街巷人声，按 B 取消' : (on ? '关闭声音' : '开启声音') + ' (B)',
  )
  const button = $('[data-action=voices]')
  button.setAttribute('aria-pressed', String(on))
  button.setAttribute('aria-busy', String(voices.waiting))
  updateSoundControls({
    master: snap.master,
    music: snap.music,
    ambient: snap.ambient,
    voice: snap.voice,
    musicVolume: snap.musicVolume,
    ambientVolume: snap.ambientVolume,
    voiceVolume: snap.voiceVolume,
    voiceWaiting: voices.waiting,
  })
}
function recueVoice() {
  if (voices.waiting && tour?.shot && tour.exchange && !tour.paused && !reduce.matches) {
    const { shot } = tour
    tour.start = v.activity.cue(shot.id, shot.time, shot.seconds)
    tour.swap = performance.now() + (tour.remaining = shot.seconds * 1000)
    tour.exchange = false
  }
}
function enableVoicesFromGesture() {
  if (!soundscape.preferences.voice || voices.enabled) return
  const pending = voices.toggle()
  if (pending) void pending.then(syncSoundUi)
  syncSoundUi()
  recueVoice()
}
function disableVoices() {
  if (voices.enabled) voices.toggle()
  syncSoundUi()
}
function toggleMaster() {
  const next = !soundscape.preferences.master
  soundscape.setMaster(next)
  if (next) enableVoicesFromGesture()
  else disableVoices()
  syncSoundUi()
}
function setLayerPreference(layer: SoundLayer, on: boolean) {
  if (on && !soundscape.preferences.master) soundscape.setMaster(true)
  soundscape.setLayer(layer, on)
  if (layer === 'voice') {
    if (on && soundscape.preferences.master) enableVoicesFromGesture()
    else if (!on) disableVoices()
  }
  syncSoundUi()
}
function handleSoundControl(el: HTMLElement) {
  const key = el.dataset.sound
  if (key === 'panel') {
    setSoundPopover(!soundPopoverOpen())
    return
  }
  if (key === 'close') {
    setSoundPopover(false)
    return
  }
  if (key === 'master') {
    toggleMaster()
    return
  }
  if (key === 'music' || key === 'ambient' || key === 'voice') {
    setLayerPreference(key, !soundscape.preferences[key])
  }
}
function setLayerVolume(layer: SoundLayer, value: number) {
  soundscape.setVolume(layer, value)
  syncSoundUi()
}
const pause = $('#pause')
let quiet = false
let restful = 0
function clean(on: boolean) {
  quiet = on
  stage.classList.toggle('quietView', on)
  if (on) {
    closePanel()
    if (!tour?.shot) stopTour()
  }
}
function menu(open: boolean) {
  pause.hidden = !open
  stage.classList.toggle('paused', open)
  if (open) {
    setSoundPopover(false)
    clean(false)
    nav.clearKeys()
    tool(
      'full',
      document.fullscreenElement ? 'shrink' : 'expand',
      document.fullscreenElement ? '退出全屏' : '全屏游览',
    )
    tool('pin', showLabels ? 'pin' : 'unpin', showLabels ? '关闭标注' : '地标标注')
    tool('walk', 'walk', nav.mode === 'walk' ? '退出步行' : '步行')
    for (const b of pause.querySelectorAll<HTMLButtonElement>('#view-tools button'))
      b.setAttribute('aria-pressed', String(b.dataset.action === nav.mode))
    $('#camp [data-action=menu]').focus({ preventScroll: true })
  } else canvas.focus({ preventScroll: true })
}
function dock() {
  const walk = nav.mode === 'walk',
    mounted = nav.mounted,
    air = nav.mode === 'bird'
  stage.classList.toggle('walking', walk)
  stage.classList.toggle('touring', !!tour)
  stage.dataset.mode = nav.mode
  stage.classList.toggle('mounted', mounted)
  $('#joystick').hidden = !walk && !mounted
  const item = (id: string, glyph: SymbolName, title: string) =>
    `<button data-action="${id}">${icon(glyph, 19)}<span>${title}</span></button>`
  $('#dock').innerHTML = tour
    ? `<div id="tour-text"><small>${String(tour.index + 1).padStart(2, '0')} / ${tour.shot ? sequence.length : city.sites.length}　${esc(city.name)}</small><button data-go="${current!.id}">${esc(tour.shot?.title ?? current!.name)} ${icon('next', 17)}</button><p>${esc(tour.shot?.detail ?? current!.text)}</p></div>
   <div class="dockline">${item('prev', 'prev', '上一处')}${item('pause', tour.paused ? 'play' : 'pause', tour.paused ? '继续' : '暂停')}${item('next', 'next', '下一处')}${tour.shot ? `<button data-action="horse" aria-label="在此骑马" title="在此骑马 (F)">${horseIcon}<span>骑马</span></button>` : ''}${item('stop', 'x', '结束')}</div>`
    : mounted
      ? `<div class="instruments">
   <div class="gait">${modeIcon(air)} ${air ? '飞鸟' : '骑马'}<span id="aux"></span></div>
   <div class="motion"><b id="speed">0</b><span>km/h</span></div>
   <button class="swap" data-action="switch" title="切换视角 (F)"><kbd>F</kbd>${modeIcon(!air)}${air ? '切换骑马' : '切换飞鸟'}</button></div>`
      : `<div class="dockline">${walk ? item('walk', 'x', '退出步行') : ''}<button data-action="horse">${horseIcon}骑马</button><button data-action="bird">${icon('bird', 21)}飞鸟</button></div>`
  // Keep the caption above the actual controls as the text wraps or
  // changes language. Retain the same live region when rebuilding the HUD.
  if (tour) $('#dock').prepend(caption)
  else if (caption.parentElement !== $('#hud')) $('#quick').before(caption)
  const hint = (keys: string, action: string) =>
    `<span>${keys
      .split(' ')
      .map((k) => `<kbd>${k}</kbd>`)
      .join('')}${action}</span>`
  $('#walkHint').innerHTML = mounted
    ? hint('W S', '进退') +
      hint('A D', '转向') +
      (air ? hint('Q E', '降升') : '') +
      hint('Shift', '加速')
    : walk
      ? hint('W A S D', '步行') + hint('Shift', '加速')
      : tour
        ? ''
        : '拖动旋转　滚轮缩放　右键平移'
  $('#walkHint').hidden = !!tour
  restful = performance.now() + 7800
  stage.classList.remove('still')
}
function ride(mode: 'horse' | 'bird', home = false) {
  const arrived = !!current && !nav.mounted
  // Hand off the light of this shot along with the location. Ordinary
  // cancellation still restores the lighting chosen before the tour.
  if (!home && tour?.shot) dark = !!tour.shot.night
  closePanel()
  stopTour()
  if (!detailed) {
    detailed = true
    v.setDetail(true)
    tool('layers', 'layers', '复原图层')
  }
  const origin = arrived && !home ? current : undefined
  if (!home && nav.mode === mode && !arrived) return
  const recommended = !home && nav.mode === 'bird' && nav.travel.flyingHome && mode === 'horse'
  current = undefined
  nav.go(mode, origin, home || recommended, home || arrived)
  showTitle()
}
function saveShot() {
  v.shadows()
  v.draw(performance.now(), tour?.shot ? v.lights.seconds.value : undefined)
  canvas.toBlob((blob) => {
    if (!blob) {
      status('保存失败，请再试一次')
      return
    }
    const a = document.createElement('a'),
      url = URL.createObjectURL(blob)
    a.href = url
    a.download = `城阙志-${city.name}-${nav.mode}-${Date.now()}.png`
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 30000)
    status('已导出不含 HUD 的画面')
  })
}
function showCity(c: City, site?: string) {
  closePanel()
  stopTour()
  const preferred = nav.mode === 'horse' ? 'horse' : 'bird'
  nav.leaveWalk(false)
  nav.clearKeys()
  nav.animation = undefined
  city = c
  current = city.sites.find((f) => f.id === site)
  v.load(c)
  voices.stop()
  soundscape.setCity(c, v.pen.ground)
  v.setDetail(detailed)
  nav.fly(city.home, 0)
  header(cities, city, draft)
  pinsForCity()
  dock()
  hud.setCity(city)
  if (current) openPanel(current)
  else if (!draft && detailed) ride(preferred, true)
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
    nav.fly(
      [x, z, 3, Math.min(city.extent ? 14700 : 1390, Math.max(119, span * 1.59)), 18, 55],
      770,
    )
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
  if (key === 'menu') {
    menu(pause.hidden)
    return
  }
  if (!pause.hidden) menu(false)
  if (editor.action(key)) return
  if (key === 'close') {
    if (modal.open) modal.close()
    else closePanel()
    return
  }
  switch (key) {
    case 'switch':
      ride(tour?.shot || nav.mode === 'bird' ? 'horse' : 'bird')
      break
    case 'horse':
    case 'bird':
      ride(key)
      break
    case 'orbit': {
      closePanel()
      stopTour()
      const profile = v.pen.city.home
      if (nav.mounted) {
        const t = nav.travel
        const d = nav.mode === 'bird' ? Math.max(64, t.height * 1.59) : 47
        const pose: Pose = [
          t.x - d * Math.sin(t.yaw) * 0.78,
          t.z - d * Math.cos(t.yaw) * 0.78,
          5,
          d,
          (t.yaw * 180) / Math.PI,
          21,
        ]
        nav.fly(pose, 780, false)
      } else nav.fly(profile, 780)
      current = undefined
      showTitle()
      break
    }
    case 'voices':
      // The first opt-in often follows a visible question. Re-cue the
      // exchange on the same shot, not the entire tour or a free ride.
      toggleMaster()
      break
    case 'hud':
      clean(!quiet)
      break
    case 'photo':
      saveShot()
      break
    case 'layers': {
      openModal(
        head('复原说明', '切换图层') +
          `<div class="body choices">
       <button data-action="scene">${icon('art', 24)}<div><strong>街市演绎 ${detailed ? ' · 当前' : ''}</strong><span>查看完整街坊、人物、船只与景物。这些细节用于表现城市生活。</span></div>${icon('next')}</button>
       <button data-action="landmarks">${icon('place', 24)}<div><strong>地标复原 ${!detailed ? ' · 当前' : ''}</strong><span>隐藏批量生成的街坊和活动，比较地标、道路、水系和城墙的关系。各处形制仍有推演。</span></div>${icon('next')}</button>
       ${draft ? '' : `<button data-action="evidence">${icon('book', 24)}<div><strong>史料城图</strong><span>按考古、文献、研究或遗存筛选依据，逐处查阅判断与疑问。</span></div>${icon('next')}</button>`}
       <p class="fine">各图层均含推演。直接点击地标查看来源。</p></div>`,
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
      if (tour?.shot) stopTour()
      detailed = key === 'scene'
      if (!detailed && nav.mode !== 'vista') nav.fly(city.home, 540)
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
      current = undefined
      nav.planView()
      showTitle()
      break
    case 'home':
      stopTour()
      closePanel()
      current = undefined
      if (nav.mounted) ride(nav.mode === 'horse' ? 'horse' : 'bird', true)
      else nav.fly(city.home)
      showTitle()
      break
    case 'north':
      nav.interrupt()
      if (nav.mounted) {
        nav.travel.yaw = 0
        nav.travel.flyingHome = false
      } else nav.fly([...v.pose.slice(0, 4), 0, v.pose[5]] as Pose, 585, false)
      break
    case 'in':
    case 'out':
      nav.interrupt()
      nav.fly(
        v.pose.map((n, i) =>
          i === 3
            ? Math.max(9, Math.min(city.extent ? 34600 : 1620, n * (key === 'in' ? 0.68 : 1.47)))
            : n,
        ) as Pose,
        270,
        false,
      )
      break
    case 'night':
      if (tour?.shot) {
        dark = !!tour.shot.night
        stopTour()
      }
      dark = !dark
      showTitle()
      lightControl(dark)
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
      tool('pin', showLabels ? 'pin' : 'unpin', showLabels ? '关闭标注' : '地标标注')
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
      if (tour?.shot) dark = !!tour.shot.night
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
    case 'cinema':
      if (tour?.shot) stopTour()
      else filmVisit()
      break
    case 'tour':
      if (tour?.shot) stopTour()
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
      const i =
        (tour?.index ?? city.sites.findIndex((s) => s === current)) + (key === 'prev' ? -1 : 1)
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
  el.innerHTML = icon(glyph, 20) + (el.closest('#view-tools') ? label : '')
}
function events() {
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) voices.stop()
    soundscape.setHidden(document.hidden)
  })
  window.addEventListener('blur', () => soundscape.setFocused(false))
  window.addEventListener('focus', () => soundscape.setFocused(true))
  window.addEventListener('pagehide', (ev) => {
    voices.stop()
    if (ev.persisted) soundscape.setHidden(true)
    else void soundscape.dispose()
  })
  window.addEventListener('pageshow', () => {
    soundscape.setHidden(document.hidden)
    soundscape.setFocused(true)
  })
  setMenu()
  mountSoundControls()
  syncSoundUi()
  document
    .querySelectorAll<HTMLElement>('[data-icon]')
    .forEach((el) => (el.innerHTML = icon(el.dataset.icon as SymbolName, 19)))
  nav.onMode = dock
  nav.onNoGround = () => status('附近没有找到可通行的地面，请换个地点再试')
  nav.onPick = (id) => openPanel(city.sites.find((s) => s.id === id))
  nav.onInput = () => {
    if (nav.overview) {
      nav.overview = false
      showTitle()
    }
    stage.classList.add('still')
    restful = 0
    if (tour?.shot) stopTour()
    else if (tour && !tour.paused) pauseTour()
  }
  document.addEventListener('click', (ev) => {
    if (!(ev.target instanceof Element)) return
    const soundEl = ev.target.closest<HTMLElement>('[data-sound]')
    if (soundEl) {
      handleSoundControl(soundEl)
      return
    }
    if (ev.target.closest('#sound-popover, #camp-sound')) return
    const el = ev.target.closest<HTMLElement>('[data-action],[data-go],[data-city]')
    if (!el) {
      if (ev.target === pause) menu(false)
      if (soundPopoverOpen()) setSoundPopover(false)
      return
    }
    if (soundPopoverOpen()) setSoundPopover(false)
    if (el.dataset.action) action(el.dataset.action)
    else if (el.dataset.go) {
      modal.close()
      nav.onPick(el.dataset.go)
    } else if (el.dataset.city && !draft) {
      modal.close()
      if (!pause.hidden) menu(false)
      showCity(cities.find((c) => c.id === el.dataset.city)!)
    }
  })
  document.addEventListener('input', (ev) => {
    if (!(ev.target instanceof HTMLInputElement)) return
    const layer = ev.target.dataset.soundVolume
    if (layer === 'music' || layer === 'ambient' || layer === 'voice')
      setLayerVolume(layer, Number(ev.target.value) / 100)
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
    if (
      e.ctrlKey ||
      e.altKey ||
      e.metaKey ||
      e.repeat ||
      modal.open ||
      (e.target instanceof Element && e.target.closest('input,textarea,select,[contenteditable]'))
    )
      return
    if (e.key === 'Escape') {
      if (soundPopoverOpen()) setSoundPopover(false)
      else if (!pause.hidden) menu(false)
      else if (quiet) clean(false)
      else if (!panel.hidden) closePanel()
      else if (tour) stopTour()
      else if (nav.mode === 'walk') nav.leaveWalk()
      else menu(true)
      return
    }
    if (
      (e.key === 'Enter' || e.key === ' ') &&
      e.target instanceof SVGElement &&
      e.target.dataset.go
    ) {
      e.preventDefault()
      modal.close()
      nav.onPick(e.target.dataset.go)
      return
    }
    if (!draft && /^Digit[1-4]$/.test(e.code)) {
      const c = cities[Number(e.code.slice(-1)) - 1]
      if (c) {
        if (!pause.hidden) menu(false)
        showCity(c)
      }
      return
    }
    if (!pause.hidden) return
    const commands: Record<string, string> = {
      KeyB: 'voices',
      KeyM: 'atlas',
      KeyL: 'list',
      KeyT: 'tour',
      KeyC: 'cinema',
      KeyV: 'orbit',
      KeyF: 'switch',
      KeyH: 'hud',
      KeyN: 'night',
      KeyR: 'home',
      KeyP: 'photo',
      KeyI: 'pin',
    }
    if (commands[e.code]) {
      e.preventDefault()
      action(commands[e.code])
    }
  })
  pause.addEventListener('pointerdown', (e) => {
    if (e.target === pause) e.preventDefault()
  })
  $('#world').addEventListener('dblclick', () => {
    if (quiet) clean(false)
  })
  for (const btn of document.querySelectorAll<HTMLElement>('[data-hold]')) {
    const key = btn.dataset.hold!
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault()
      btn.setPointerCapture(e.pointerId)
      nav.held.add(key)
    })
    btn.addEventListener('lostpointercapture', () => nav.held.delete(key))
  }
  let tap = 0
  canvas.addEventListener('pointerup', (e) => {
    if (!quiet || e.pointerType !== 'touch') return
    const now = performance.now()
    if (now - tap < 410) clean(false)
    tap = now
  })
  window.addEventListener('resize', () => {
    v.resize()
    offset()
    if (nav.overview) nav.planView(0)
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
    nav.onInput()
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
  const elapsed = Math.max(0, now - last)
  const dt = Math.min(0.07, elapsed / 1000)
  last = now
  let sceneTime: number | undefined
  if (!modal.open && pause.hidden) {
    if (tour?.shot && !tour.paused && voices.waiting && !reduce.matches) tour.swap += elapsed
    if (tour && !tour.paused && now > tour.swap) visit(tour.index + 1)
    if (tour?.shot) {
      const { shot, paused, remaining, swap, start } = tour
      const t = Math.max(0, shot.seconds - Math.max(0, paused ? remaining : swap - now) / 1000)
      compose(v, shot, reduce.matches ? 0.5 : t / shot.seconds)
      sceneTime = (start ?? 0) + (reduce.matches ? shot.seconds * 0.5 : t)
    } else nav.update(now, dt)
  } else {
    if (tour && !tour.paused) tour.swap += elapsed
    nav.clearKeys()
  }
  if (restful && now > restful) {
    stage.classList.add('still')
    restful = 0
  }
  if (now - lastLabel > 23) {
    project()
    lastLabel = now
  }
  if (!tour?.shot) v.lighting(dark ? 1 : 0, reduce.matches ? 1 : dt)
  v.activity.riding = nav.mode === 'horse'
  if (pause.hidden && !modal.open) v.draw(now, sceneTime)
  const camera = v.camera.position
  const ground = v.pen.ground
  soundscape.update({
    x: camera.x,
    z: camera.z,
    height: Math.max(0, camera.y - ground.elevation(camera.x, camera.z)),
    night: v.lights.night.value,
    speed: nav.mode === 'horse' ? Math.abs(nav.travel.speed) : 0,
    riding: nav.mode === 'horse' && !nav.travel.moving,
    paused: !!tour?.paused && !reduce.matches,
    hidden: document.hidden,
  })
  const audible = !modal.open && pause.hidden && !document.hidden
  const line = reduce.matches
    ? v.activity.narrate(now * 0.001, v.camera, audible && voices.enabled && !voices.waiting)
    : audible
      ? v.activity.speaking
      : undefined
  if (tour?.shot && line?.exchange) tour.exchange = true
  voices.update(line, !!tour?.paused && !reduce.matches)
  requestAnimationFrame(frame)
}
try {
  v = new Viewer(canvas)
  nav = new Navigation(v)
  events()
  showCity(city, query.get('site') ?? undefined)
  if (!detailed) tool('layers', 'place', '地标复原 · 切换图层')
  if (query.get('mode') === 'horse') ride('horse', !current)
  if (query.get('mode') === 'bird' && current) ride('bird')
  if (query.get('walk') === '1' || query.get('mode') === 'walk') action('walk')
  if (query.get('mode') === 'vista' && nav.mounted) nav.fly(city.home, 0)
  if (query.get('mode') === 'overview' && !current) {
    nav.planView(0)
    showTitle()
  }
  if (dark) {
    v.lighting(1, 1)
    lightControl(true)
  }
  if (query.get('mode') === 'cinema')
    filmVisit(
      Math.max(
        0,
        sequence.findIndex((s) => s.id === query.get('shot')),
      ),
    )
  if (query.get('hud') === '0') clean(true)
  if (query.has('contribute'))
    editor.open(city, current, query.get('contribute') === 'new' ? 'new' : undefined)
  if (import.meta.env.DEV)
    Object.assign(window, {
      v,
      cs: cities,
      nav,
      sound: () => {
        const diag = soundscape.diagnostics()
        const voiceActive = voices.activeSources
        return {
          ...diag,
          sources: {
            ...diag.sources,
            voice: voiceActive,
            total: diag.sources.hoof + diag.sources.media + voiceActive,
          },
          voices: {
            enabled: voices.enabled,
            waiting: voices.waiting,
            activeSources: voiceActive,
          },
        }
      },
    })
  canvas.addEventListener('webglcontextlost', (ev) => {
    ev.preventDefault()
    status('图形上下文丢失，正在恢复')
  })
  canvas.addEventListener('webglcontextrestored', () => {
    v.shadows()
    status('画面已恢复')
  })
  void Promise.race([
    v.textures.pending(),
    new Promise((resolve) => setTimeout(resolve, 9000)),
  ]).then(() => {
    requestAnimationFrame((t) => {
      if (tour?.shot) tour.swap = t + tour.remaining
      if (modal.open) v.draw(t)
      frame(t)
      $('#loading').hidden = true
    })
  })
} catch (err) {
  console.error(err)
  $('#loading').innerHTML =
    `<h2>暂时无法显示三维场景</h2><p><a href="?view=evidence">进入史料城图</a>，也可以在支持 WebGL 2 的浏览器中开启硬件加速。</p><p>${esc(errorText(err))}</p><a href="https://github.com/ziyuant222/ancient-cities/tree/main/cities">阅读四城数据</a>`
}
