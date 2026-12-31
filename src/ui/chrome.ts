import type { City, Proposal } from '../types'
import { DEFAULT_PREFERENCES } from '../scene/audio/preferences'
import { $, esc, icon } from './base'

export type SoundView = {
  master: boolean
  music: boolean
  ambient: boolean
  voice: boolean
  musicVolume: number
  ambientVolume: number
  voiceVolume: number
  voiceWaiting?: boolean
}

const soundIcon = `<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="M4 7h10M18 7h2M4 12h4M12 12h8M4 17h12M20 17h0"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="17" r="2"/></svg>`

const layerCopy = {
  music: ['音乐', '昼夜交替，先淡出再淡入'],
  ambient: ['环境', '微风打底，附近环境声为主'],
  voice: ['人声', '街巷对白'],
} as const

function volume(view: SoundView, layer: 'music' | 'ambient' | 'voice') {
  return layer === 'music'
    ? view.musicVolume
    : layer === 'ambient'
      ? view.ambientVolume
      : view.voiceVolume
}

function soundRows() {
  const row = (layer: 'music' | 'ambient' | 'voice') => {
    const [label, hint] = layerCopy[layer]
    const value = Math.round(volume(defaultView, layer) * 100)
    return `<div class="sound-row" data-sound-row="${layer}">
      <button type="button" class="sound-toggle" data-sound="${layer}" aria-pressed="true" title="开关${label}"><i></i><span>${label}</span></button>
      <input type="range" min="0" max="100" step="1" value="${value}" data-sound-volume="${layer}" aria-label="${label}音量" title="${hint}" />
      <output data-sound-value="${layer}">${value}%</output>
    </div>`
  }
  return `<div class="sound-head"><strong>声音</strong><span>器乐配乐 · 历史氛围演绎</span></div>
    <div class="sound-rows">
      <div class="sound-row master" data-sound-row="master">
        <button type="button" class="sound-toggle" data-sound="master" aria-pressed="false" title="声音总开关 (B)"><i></i><span>总开关</span></button>
        <span class="sound-hint">按 B 或点击开启；首次开启后才加载音频</span>
      </div>
      ${row('music')}
      ${row('ambient')}
      ${row('voice')}
    </div>
    <p class="sound-fine">配乐：<a href="${import.meta.env.BASE_URL}audio/SOURCES.md" target="_blank" rel="noopener">Kevin MacLeod · CC BY 4.0 · 曲目与许可</a>。音量经过调整；历史氛围演绎，非唐代音乐实录。</p>`
}

const defaultView: SoundView = { ...DEFAULT_PREFERENCES }

export function mountSoundControls() {
  const quick = $('#quick')
  if (quick && !quick.querySelector('[data-sound="panel"]')) {
    const button = document.createElement('button')
    button.type = 'button'
    button.dataset.sound = 'panel'
    button.title = '声音设置'
    button.setAttribute('aria-label', '声音设置')
    button.setAttribute('aria-expanded', 'false')
    button.innerHTML = soundIcon
    const voices = quick.querySelector('[data-action="voices"]')
    quick.insertBefore(button, voices?.nextSibling ?? quick.firstChild)
  }
  const hud = $('#hud')
  if (hud && !$('#sound-popover')) {
    const popover = document.createElement('div')
    popover.id = 'sound-popover'
    popover.className = 'sound-panel'
    popover.hidden = true
    popover.setAttribute('role', 'dialog')
    popover.setAttribute('aria-label', '声音设置')
    popover.innerHTML = `<div class="sound-inner">${soundRows()}<button type="button" class="sound-close" data-sound="close" aria-label="关闭声音设置" title="关闭">${icon('x', 18)}</button></div>`
    hud.append(popover)
  }
  const camp = $('#camp')
  if (camp && !$('#camp-sound')) {
    const section = document.createElement('section')
    section.id = 'camp-sound'
    section.className = 'sound-panel camp-sound'
    section.setAttribute('aria-label', '声音设置')
    section.innerHTML = soundRows()
    const foot = camp.querySelector('.pausefoot')
    if (foot) camp.insertBefore(section, foot)
    else camp.append(section)
  }
}

export function setSoundPopover(open: boolean) {
  const popover = document.getElementById('sound-popover')
  if (!popover) return
  popover.hidden = !open
  document
    .querySelectorAll<HTMLButtonElement>('[data-sound="panel"]')
    .forEach((button) => button.setAttribute('aria-expanded', String(open)))
}

export function soundPopoverOpen() {
  const popover = document.getElementById('sound-popover')
  return !!popover && !popover.hidden
}

export function updateSoundControls(view: SoundView) {
  document.querySelectorAll<HTMLButtonElement>('[data-sound="master"]').forEach((button) => {
    button.setAttribute('aria-pressed', String(view.master))
  })
  for (const layer of ['music', 'ambient', 'voice'] as const) {
    const [label] = layerCopy[layer]
    document
      .querySelectorAll<HTMLButtonElement>('[data-sound="' + layer + '"]')
      .forEach((button) => {
        button.setAttribute('aria-pressed', String(view[layer]))
        button.title = (view[layer] ? '关闭' : '开启') + label
        if (layer === 'voice') button.classList.toggle('loading', !!view.voiceWaiting)
      })
    const percent = Math.round(volume(view, layer) * 100)
    document
      .querySelectorAll<HTMLInputElement>('[data-sound-volume="' + layer + '"]')
      .forEach((input) => {
        if (input.value !== String(percent)) input.value = String(percent)
        input.setAttribute('aria-valuetext', percent + '%')
      })
    document
      .querySelectorAll<HTMLOutputElement>('[data-sound-value="' + layer + '"]')
      .forEach((out) => {
        out.textContent = percent + '%'
      })
  }
  document.querySelectorAll<HTMLElement>('.sound-panel').forEach((panel) => {
    panel.classList.toggle('muted', !view.master)
  })
}
export function header(cities: City[], city: City, draft?: Proposal) {
  $('#nav').hidden = false
  const initial = cities.slice(0, 4)
  const option = (c: City) =>
    `<button data-city="${c.id}" aria-pressed="${c.id === city.id}"><small>${esc(c.era)}</small><strong>${esc(c.name)}</strong></button>`
  $('#cities').innerHTML =
    initial.map(option).join('') +
    (cities.length > 4
      ? `<button class="more" data-action="cities">${initial.includes(city) ? '更多' : esc(city.name)}${icon('down', 14)}</button>`
      : '')
  for (const b of document.querySelectorAll<HTMLButtonElement>('#cities button'))
    b.disabled = !!draft
}
export function proposalBar(proposal: Proposal) {
  const el = $('#proposal-bar')
  el.hidden = false
  el.innerHTML = `<strong>提案预览 · 未发布</strong><button data-action="resume">继续修改</button>${proposal.action === 'new' ? ' <button data-action="extendMap">画城图</button> <button data-action="extendSite">加地标</button>' : ''}<button class="primary" data-action="send">提交方式</button><button data-action="discard" aria-label="退出提案预览" title="退出提案预览">${icon('x')}</button>`
}
