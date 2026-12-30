import type { City, Plan, Point } from '../types'
import { starterPlan, lots } from '../catalog.mjs'
import { esc } from './base'
const colors: Record<string, string> = {
  ward: '#bba16c',
  house: '#c1a679',
  bazaar: '#bb7a4d',
  forest: '#97a873',
  garden: '#9db675',
  court: '#bb7557',
  park: '#9eac7a',
  plaza: '#cba887',
  road: '#fff7da',
  avenue: '#fff7da',
  river: '#72abac',
  moat: '#77aeae',
  causeway: '#f8e4ae',
  wall: '#865942',
}
export function atlas(c: City, mode: 'full' | 'mini' | 'edit' | 'layout', dot?: Point) {
  const p = c.plan ?? (starterPlan(c.theme) as Plan),
    small = mode === 'mini'
  const zones = p.zones
    .map(
      (z) =>
        `<rect x="${z.rect[0]}" y="${z.rect[1]}" width="${z.rect[2]}" height="${z.rect[3]}" fill="${colors[z.kind]}" opacity=".56"/>`,
    )
    .join('')
  const ways = p.ways
    .map(
      (w) =>
        `<polyline points="${w.points.join(' ')}" fill="none" stroke-linejoin="round" stroke="${colors[w.kind]}" stroke-width="${Math.max(w.width, small ? 9 : 4)}"/>`,
    )
    .join('')
  const lakes = p.lakes.map((l) => `<polygon points="${l.join(' ')}" fill="#7eaead"/>`).join('')
  const markers = c.sites
    .map((s, i) => {
      const [w, d] = lots[s.kind],
        a = s.angle ?? 0,
        k = s.size ?? 1
      return `<g transform="translate(${s.at.join(' ')})"><rect transform="rotate(${-a})" x="${(-w * k) / 2}" y="${(-d * k) / 2}" width="${w * k}" height="${d * k}" fill="#a05231" opacity=".5"/>${mode === 'full' ? `<g tabindex="0" role="button" data-go="${s.id}" aria-label="${esc(s.name)}"><circle r="29" stroke="#fff8de" stroke-width="4" fill="#9f3926"/><text y="10" text-anchor="middle" font-size="34" fill="#fffdf2">${i + 1}</text></g>` : `<circle r="${small ? 16 : 11}" fill="#983922"/>`}</g>`
    })
    .join('')
  return `<svg class="chart ${mode}" viewBox="-500 -500 1000 1000" xmlns="http://www.w3.org/2000/svg"><title>${esc(c.name)} · 布局示意</title><path fill="#e7dabc" d="M-500-500H500V500H-500Z"/>${zones}${lakes}${ways}${markers}
 ${small ? `<g id="fov"><path d="M0 0L-81-172 A190 190 0 0 1 81-172Z" fill="#fff7de" opacity=".79"/><path d="M0-58L39 36 0 19 -39 36Z" fill="#1a403e" stroke="#fff8d9" stroke-width="12"/></g>` : ''}
 ${mode === 'edit' ? `<g id="edit-dot" transform="translate(${(dot ?? [0, 0]).join(' ')})" stroke="#263f3e" stroke-width="7" fill="none"><circle r="36"/><path d="M-56 0H56M0-56V56"/></g>` : ''}</svg>`
}
