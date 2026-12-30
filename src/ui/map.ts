import type { City, Plan, Point } from '../types'
import { starterPlan, lots, span } from '../catalog.mjs'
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
    small = mode === 'mini',
    factor = span(c) / 500
  const zones = p.zones
    .map(
      (z) =>
        `<rect x="${z.rect[0]}" y="${z.rect[1]}" width="${z.rect[2]}" height="${z.rect[3]}" fill="${colors[z.kind]}" opacity=".56"/>`,
    )
    .join('')
  const ways = p.ways
    .map(
      (w) =>
        `<polyline points="${w.points.join(' ')}" fill="none" stroke-linejoin="round" stroke="${colors[w.kind]}" stroke-width="${Math.max(w.width, (small ? 9 : 2) * factor)}"/>`,
    )
    .join('')
  const lakes = p.lakes.map((l) => `<polygon points="${l.join(' ')}" fill="#7eaead"/>`).join('')
  // Move labels, never sites. Leader lines keep dense axial layouts readable.
  const placed: Point[] = []
  let footprints = '',
    leaders = '',
    markers = ''
  for (const [i, site] of c.sites.entries()) {
    const [w, d] = lots[site.kind],
      k = site.size ?? 1,
      [x, z] = site.at
    footprints += `<rect transform="translate(${x} ${z}) rotate(${-(site.angle ?? 0)})" x="${-w * k * 0.5}" y="${-d * k * 0.5}" width="${w * k}" height="${d * k}" fill="#a05231" opacity=".5"/>`
    if (mode !== 'full') {
      markers += `<circle cx="${x}" cy="${z}" r="${(small ? 16 : 11) * factor}" fill="#983922"/>`
      continue
    }
    let X = x,
      Z = z
    choose: for (let ring = 0; ring < 19; ring++) {
      const steps = ring === 0 ? 1 : 8 * ring
      for (let j = 0; j < steps; j++) {
        const a = ((i % 2 ? -1 : 1) * Math.PI * j * 2) / steps + Math.PI * (i % 2)
        const u = Math.max(
          -464 * factor,
          Math.min(464 * factor, x + Math.cos(a) * ring * 77 * factor),
        )
        const v = Math.max(
          -464 * factor,
          Math.min(464 * factor, z + Math.sin(a) * ring * 77 * factor),
        )
        if (placed.every(([a, b]) => Math.hypot(a - u, b - v) > 67 * factor)) {
          X = u
          Z = v
          break choose
        }
      }
    }
    placed.push([X, Z])
    if (x !== X || z !== Z)
      leaders += `<path d="M${x} ${z} L${X} ${Z}" stroke="#7b3826" stroke-width="${3 * factor}"/><circle cx="${x}" cy="${z}" r="${7 * factor}" fill="#7b3826"/>`
    markers += `<g transform="translate(${X} ${Z}) scale(${factor})" tabindex="0" role="button" data-go="${site.id}" aria-label="${esc(site.name)}"><title>${esc(site.name)}</title><circle r="29" stroke="#fff8de" stroke-width="4" fill="#9f3926"/><text y="10" text-anchor="middle" font-size="34" fill="#fffdf2">${i + 1}</text></g>`
  }
  return `<svg class="chart ${mode}" viewBox="${-span(c)} ${-span(c)} ${2 * span(c)} ${2 * span(c)}" xmlns="http://www.w3.org/2000/svg"><title>${esc(c.name)} · 布局示意</title><path fill="#e7dabc" transform="scale(${factor})" d="M-500-500H500V500H-500Z"/>${zones}${lakes}${ways}${footprints}${leaders}${markers}
 ${small ? `<g id="fov"><path d="M0 0L-81-172 A190 190 0 0 1 81-172Z" fill="#fff7de" opacity=".79"/><path d="M0-58L39 36 0 19 -39 36Z" fill="#1a403e" stroke="#fff8d9" stroke-width="12"/></g>` : ''}
 ${mode === 'edit' ? `<g id="edit-dot" transform="translate(${(dot ?? [0, 0]).join(' ')}) scale(${factor})" stroke="#263f3e" stroke-width="7" fill="none"><circle r="36"/><path d="M-56 0H56M0-56V56"/></g>` : ''}</svg>`
}
