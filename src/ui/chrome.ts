import type { City, Proposal } from '../types'
import { $, esc, icon } from './base'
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
