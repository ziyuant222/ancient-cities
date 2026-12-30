import { Vector3 } from 'three'
import type { City, Point, Site } from '../types'
import type { Ground } from '../scene/plan'
import type { Navigation } from '../scene/navigation'
import { radians } from '../scene/geometry'
import { span, lots, starterPlan } from '../catalog.mjs'
import { $, esc, icon, type SymbolName } from './base'
const TAU = Math.PI * 2
const wrap = (d: number) => (((d % 360) + 540) % 360) - 180
const ring = (g: CanvasRenderingContext2D, r: number, ink: string, width = 1.4) => {
  g.beginPath()
  g.strokeStyle = ink
  g.lineWidth = width
  g.arc(0, 0, r, 0, TAU)
  g.stroke()
}

// Keep a small high-resolution riding chart. Rebuild only after the rider
// leaves its inner square. A 12 km texture would blur the gaps between houses.
const chartHalf = 352
function radarBase(city: City, local?: { ground: Ground; x: number; z: number }) {
  const size = local ? 1024 : city.extent ? 2048 : 1536
  const c = document.createElement('canvas')
  c.width = c.height = size
  const g = c.getContext('2d')!
  const plan = city.plan ?? starterPlan(city.theme)
  g.fillStyle = '#383930'
  g.fillRect(0, 0, size, size)
  g.translate(size * 0.5, size * 0.5)
  const factor = size / (local ? 2 * chartHalf : span(city) * 2 + 100)
  g.scale(factor, factor)
  if (local) g.translate(-local.x, -local.z)
  for (const z of plan.zones) {
    const [x, y, w, h] = z.rect
    g.fillStyle = (
      {
        forest: '#2b3b2f',
        park: '#405042',
        house: '#686052',
        bazaar: '#73533c',
        court: '#645541',
        plaza: '#5e5746',
        ward: '#554c3b',
        garden: '#46523a',
      } as Record<string, string>
    )[z.kind]
    g.fillRect(x, y, w, h)
    g.strokeStyle = '#26272670'
    g.strokeRect(x, y, w, h)
    if (!city.extent && ['house', 'ward', 'bazaar'].includes(z.kind)) {
      g.lineWidth = 2.2
      g.strokeStyle = '#22282078'
      for (let k = x + 16; k < x + w; k += 22) {
        g.beginPath()
        g.moveTo(k, y)
        g.lineTo(k, y + h)
        g.stroke()
      }
      for (let k = y + 19; k < y + h; k += 21) {
        g.beginPath()
        g.moveTo(x, k)
        g.lineTo(x + w, k)
        g.stroke()
      }
    }
  }
  const water = '#396568'
  for (const lake of local ? [...plan.lakes, ...local.ground.ponds] : plan.lakes) {
    g.beginPath()
    for (const [x, y] of lake) g.lineTo(x, y)
    g.closePath()
    g.fillStyle = water
    g.fill()
    g.strokeStyle = '#a89968'
    g.lineWidth = 2.6
    g.stroke()
  }
  for (const path of plan.ways) {
    g.beginPath()
    for (const [x, y] of path.points) g.lineTo(x, y)
    g.lineJoin = 'round'
    g.lineCap = 'round'
    g.lineWidth = path.width + 2
    g.strokeStyle = '#25251c'
    g.stroke()
    g.lineWidth = path.width
    g.strokeStyle =
      path.kind === 'wall'
        ? '#9b643d'
        : path.kind === 'river' || path.kind === 'moat'
          ? water
          : '#ad996e'
    g.stroke()
  }
  if (local) {
    // Use the same oriented rectangles and bridge decks as the rider.
    const { ground, x, z } = local
    for (const b of [...ground.terraces, ...ground.bridges]) {
      if (
        Math.abs(b.x - x) > chartHalf + b.len + b.width ||
        Math.abs(b.z - z) > chartHalf + b.len + b.width
      )
        continue
      g.save()
      g.translate(b.x, b.z)
      g.rotate(-b.angle)
      g.fillStyle = 'top' in b ? '#947356' : '#d3b980'
      g.fillRect(-b.width * 0.5, -b.len * 0.5, b.width, b.len)
      g.restore()
    }
    g.lineWidth = 0.87
    for (const b of ground.nearby(x, z, chartHalf)) {
      if (b.w < 0.71 && b.d < 0.71) continue
      g.save()
      g.transform(b.c, -b.s, b.s, b.c, b.x, b.z)
      const w = b.w - 0.42,
        d = b.d - 0.42
      g.fillStyle = Math.min(w, d) < 1.6 ? '#b08254' : '#41352b'
      g.strokeStyle = '#c29b65'
      g.fillRect(-w, -d, 2 * w, 2 * d)
      g.strokeRect(-w, -d, 2 * w, 2 * d)
      g.restore()
    }
    return c
  }
  for (const s of city.sites) {
    const [w, h] = lots[s.kind]
    g.save()
    g.translate(...s.at)
    g.rotate(-(s.angle ?? 0) * radians)
    g.scale(s.size ?? 1, s.size ?? 1)
    g.fillStyle = '#a26e47'
    g.fillRect(-w * 0.39, -h * 0.41, w * 0.78, h * 0.82)
    g.strokeStyle = '#e7cb8f'
    g.lineWidth = 1.7
    g.strokeRect(-w * 0.39, -h * 0.41, w * 0.78, h * 0.82)
    g.restore()
  }
  return c
}

export const horseIcon = `<svg width="28" height="28" viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 33c0-9 3-13 7-16l-6 1c1-4 5-9 12-9l3-5 2 6 4 3 1 4 5 7-2 4-3 1-5-4-7-3m3-4c-1 7-6 7-5 15M24 15l1.5 1m2.5 11 5-6m-12-11c-5 1-9 3-10 6"/></svg>`
export const modeIcon = (f: boolean) => (f ? icon('bird', 26) : horseIcon)
function labelTime(city: City) {
  return { tang: '斜阳', song: '暮色', lake: '薄雾', capital: '晴昼' }[city.theme]
}
export function setMenu() {
  $('#cityShelf').append($('#nav'))
  const action = (key: string, sym: SymbolName, title: string, hint = '') =>
    `<button data-action="${key}" title="${title}">${icon(sym, 20)}${title}${hint ? `<kbd>${hint}</kbd>` : ''}</button>`
  $('#view-tools').innerHTML = `<div>
    <button data-action="horse">${horseIcon}骑马</button>${action('bird', 'bird', '飞鸟')}${action('walk', 'walk', '步行')}${action('orbit', 'scan', '自由观察', 'V')}
   </div><div>
   ${action('tour', 'play', '自动导览', 'T')}${action('home', 'home', '回到起点', 'R')}${action('layers', 'layers', '复原图层')}
   ${action('pin', 'pin', '地标标注')}</div><div>
   ${action('full', 'expand', '全屏游览')}${action('hud', 'hide', '隐藏信息', 'H')}${action('photo', 'camera', '保存画面', 'P')}${action('about', 'info', '史料与许可')}</div>`
}
export class Instruments {
  private map!: HTMLCanvasElement
  private local?: { map: HTMLCanvasElement; x: number; z: number; ground: Ground }
  private course = $<HTMLCanvasElement>('#bearing canvas').getContext('2d')!
  private dial = $<HTMLCanvasElement>('#atlas canvas').getContext('2d')!
  private measure = $<HTMLCanvasElement>('#city-span')
  private measureView = ''
  private previous = ''
  private bearing = 9999
  private current = ''
  private lastMap = 0
  setCity(city: City) {
    const since = city.period.replace(/^(唐代|北宋|南宋|明清格局) · /, '')
    $('#caption').innerHTML =
      `<button data-action="menu" title="切换城市 (1 – 4)" aria-label="切换城市，当前${esc(city.name)}">
    <span class="dynasty">${esc(city.era)}</span><h1>${esc(city.name)}</h1>${icon('down', 16)}
    </button><small>${esc(since)}</small>`
    this.measureView = ''
    this.measure.hidden = true
    this.map = radarBase(city)
    this.local = undefined
    this.previous = ''
    this.bearing = 9999
    this.current = ''
  }
  update(nav: Navigation, city: City, pose: number[], dark: boolean, now: number) {
    const [x, z, , distance, angle] = pose
    if (city.extent && nav.mode === 'vista' && distance > 8500 && pose[5] > 65) {
      const key = [...pose, innerWidth, innerHeight, nav.v.camera.fov].join('/')
      if (key !== this.measureView) {
        this.measureView = key
        this.outerWalls(nav, city)
      }
    } else if (!this.measure.hidden) {
      this.measure.hidden = true
      this.measureView = ''
    }
    const tr = nav.travel
    const dir = wrap(-angle)
    const sky = nav.mode === 'bird'
    const candidates = city.sites
      .map((s) => {
        const dx = s.at[0] - x,
          dz = s.at[1] - z
        const dist = Math.hypot(dx, dz)
        const tangent = wrap(Math.atan2(dx, -dz) / radians - dir)
        const angle = Math.min(155, Math.abs(tangent)) * radians
        // Prefer a landmark near the sight line. Under the bird the nearest building
        // may be behind the camera or hidden below its feet.
        const length = sky
          ? Math.min(285, Math.max(0, tr.height - 9) / Math.tan(Math.max(0.17, -tr.pitch)))
          : 22
        const score =
          nav.mode === 'vista'
            ? dist
            : dist * 0.61 +
              Math.min(185, dist) * Math.min(angle, 2.63) * 1.91 +
              (sky ? Math.abs(length - dist) * 0.65 : 0)
        return { s, dist, tangent, score }
      })
      .sort((a, b) => a.score - b.score)
    const best = candidates[0]
    if (!best) return
    const range = city.extent
      ? best.dist >= 1000
        ? (best.dist / 1000).toFixed(1) + ' 公里'
        : Math.round(best.dist) + ' 米'
      : ''
    const label = dark ? (city.extent ? '上元灯景' : '夜游') : labelTime(city)
    if (this.current !== best.s.id + dark + range) {
      const title = $('#landmark')
      title.textContent = best.s.name
      title.dataset.go = best.s.id
      title.title = '查看' + best.s.name + '的史料与复原依据'
      $('#locality').textContent = label + '  ·  ' + (range || city.era + city.name)
      this.current = best.s.id + dark + range
    }
    const view = [
      Math.round(x * 3),
      Math.round(z * 3),
      Math.round(dir * 2),
      nav.mode,
      Math.round(distance * 0.14),
    ].join('/')
    if (this.previous !== view && now - this.lastMap > 38) {
      this.mapAt(city, x, z, dir, distance, nav.mode === 'vista', nav.v.pen.ground)
      this.lastMap = now
      this.previous = view
    }
    const orientation = dir + best.tangent * 0.00001
    if (Math.abs(this.bearing - orientation) > 0.019 || now === this.lastMap) {
      this.stripe(dir, best.tangent)
      this.bearing = orientation
    }
    const speed = document.getElementById('speed')
    if (speed && nav.mounted) {
      const write = (el: HTMLElement, value: string) => {
        if (el.textContent !== value) el.textContent = value
      }
      write(speed, Math.abs(tr.speed * 3.6).toFixed(0))
      write(
        $('#aux'),
        tr.blocked
          ? '前方受阻'
          : sky
            ? `高度 ${Math.round(tr.height)} 米`
            : Math.abs(tr.speed) > 8
              ? '疾驰'
              : Math.abs(tr.speed) > 0.1
                ? '徐行'
                : '驻马',
      )
    }
  }
  /** Project the actual wall endpoints. A tick marks a kilometre on the
   * ground, including when perspective makes screen spacing uneven. */
  private outerWalls(nav: Navigation, city: City) {
    const canvas = this.measure,
      ctx = canvas.getContext('2d')!
    canvas.hidden = true
    const loop = city.plan?.ways.find(
      (way) =>
        way.kind === 'wall' &&
        way.points.length === 5 &&
        way.points[1][0] - way.points[0][0] > 5000 &&
        way.points[2][1] - way.points[1][1] > 5000,
    )?.points
    if (!loop) return
    const [nw, ne, se, sw, end] = loop
    // A community edit may have altered or removed the rectangular wall.
    if (
      nw[1] !== ne[1] ||
      sw[1] !== se[1] ||
      nw[0] !== sw[0] ||
      ne[0] !== se[0] ||
      nw[0] !== end[0] ||
      nw[1] !== end[1]
    )
      return
    const { camera, pen, renderer } = nav.v,
      { clientWidth: w, clientHeight: h } = renderer.domElement
    const k = Math.min(devicePixelRatio, 2)
    if (canvas.width !== Math.round(w * k) || canvas.height !== Math.round(h * k)) {
      canvas.width = Math.round(w * k)
      canvas.height = Math.round(h * k)
    }
    ctx.setTransform(k, 0, 0, k, 0, 0)
    ctx.clearRect(0, 0, w, h)
    const project = ([x, z]: Point) => {
      const q = new Vector3(x, pen.ground.elevation(x, z) + 5, z).project(camera)
      return { x: (q.x + 1) * w * 0.5, y: (1 - q.y) * h * 0.5 }
    }
    const width = se[0] - sw[0],
      height = se[1] - ne[1]
    const labels: string[] = []
    function side(a: Point, b: Point, metres: number, sign: number, name: string) {
      const p = project(a),
        q = project(b)
      const l = Math.hypot(q.x - p.x, q.y - p.y)
      if (
        l < 159 ||
        Math.min(p.x, q.x) < 17 ||
        Math.max(p.x, q.x) > w - 17 ||
        Math.min(p.y, q.y) < 31 ||
        Math.max(p.y, q.y) > h - 17
      )
        return
      const dx = (q.x - p.x) / l,
        dy = (q.y - p.y) / l
      const turn = Math.atan2(dy, dx)
      const label = name + '约 ' + (metres / 1000).toFixed(2) + ' 公里'
      labels.push(label)
      ctx.save()
      ctx.translate(p.x, p.y)
      ctx.rotate(turn)
      ctx.translate(0, sign * 14)
      ctx.lineWidth = 1
      ctx.shadowColor = '#180d04'
      ctx.shadowBlur = 3 * k
      ctx.shadowOffsetY = k
      ctx.fillStyle = '#ffebc0'
      ctx.strokeStyle = '#ffe3a7'
      ctx.font = (w < 700 ? '600 12px' : '600 14px') + ' Georgia,"Songti SC","STSong",serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      const gap = ctx.measureText(label).width * 0.5 + 11
      ctx.beginPath()
      ctx.moveTo(0, 0)
      ctx.lineTo(l * 0.5 - gap, 0)
      ctx.moveTo(l * 0.5 + gap, 0)
      ctx.lineTo(l, 0)
      for (let m = 0; m < metres; m += 1000) {
        const t = m / metres
        const pt = project([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])])
        const x = (pt.x - p.x) * dx + (pt.y - p.y) * dy
        if (Math.abs(x - l * 0.5) < gap) continue
        ctx.moveTo(x, m ? 0 : -8 * sign)
        ctx.lineTo(x, (m ? 4 : 6) * sign)
      }
      ctx.moveTo(l, -8 * sign)
      ctx.lineTo(l, 6 * sign)
      ctx.stroke()
      ctx.translate(l * 0.5, 0)
      if (Math.abs(turn) > Math.PI * 0.5) ctx.rotate(Math.PI)
      ctx.fillText(label, 0, 0)
      ctx.restore()
    }
    side(sw, se, width, 1, '东西')
    side(ne, se, height, -1, '南北')
    if (labels.length) {
      canvas.hidden = false
      canvas.setAttribute('aria-label', '外郭' + labels.join('，') + '，刻度间隔一公里')
    }
  }
  private stripe(heading: number, mark: number) {
    const g = this.course
    g.clearRect(0, 0, 1000, 116)
    g.save()
    g.translate(500, 0)
    g.fillStyle = '#f9eed7'
    g.textAlign = 'center'
    g.lineWidth = 2
    g.shadowColor = 'rgba(12,12,5,.85)'
    g.shadowBlur = 6
    g.shadowOffsetY = 2
    g.font = '600 27px "Songti SC","STSong",serif'
    const directions = ['北', '东北', '东', '东南', '南', '西南', '西', '西北']
    for (let i = -55; i <= 55; i++) {
      const h = i * 5
      const x = (h - heading) * 7.48
      if (Math.abs(x) > 490) continue
      g.globalAlpha = Math.min(1, (490 - Math.abs(x)) / 132)
      if (i % 9 === 0) {
        g.fillText(directions[(i / 9 + 8) % 8], x, 53)
      } else {
        const n = i % 3 === 0 ? 18 : 9
        g.fillRect(x, 43 - n * 0.5, 1.8, n)
      }
    }
    g.globalAlpha = 1
    g.fillStyle = '#f3d197'
    g.beginPath()
    g.moveTo(-9, 9)
    g.lineTo(9, 9)
    g.lineTo(0, 21)
    g.fill()
    if (Math.abs(mark) < 58) {
      g.translate(mark * 7.48, 76)
      g.rotate(0.7854)
      g.strokeStyle = '#e8c083'
      g.strokeRect(-7, -7, 14, 14)
      g.fillRect(-3, -3, 6, 6)
    }
    g.restore()
  }
  private mapAt(
    c: City,
    x: number,
    z: number,
    dir: number,
    r: number,
    vista: boolean,
    ground: Ground,
  ) {
    const g = this.dial
    g.clearRect(0, 0, 384, 384)
    g.save()
    g.translate(192, 192)
    const extent = vista
      ? Math.min(c.extent ? 15100 : 1370, Math.max(370, r * 1.8))
      : Math.min(c.extent ? 10700 : 770, Math.max(258, r * 2.49))
    const k = 330 / extent
    g.beginPath()
    g.arc(0, 0, 162, 0, TAU)
    g.fillStyle = '#1e2623'
    g.fill()
    g.save()
    g.clip()
    if (c.extent && extent < 480) {
      if (
        !this.local ||
        this.local.ground !== ground ||
        Math.abs(this.local.x - x) > 96 ||
        Math.abs(this.local.z - z) > 96
      ) {
        this.local = { ground, x, z, map: radarBase(c, { ground, x, z }) }
      }
      g.drawImage(
        this.local.map,
        (this.local.x - chartHalf - x) * k,
        (this.local.z - chartHalf - z) * k,
        2 * chartHalf * k,
        2 * chartHalf * k,
      )
    } else {
      const half = span(c) + 50
      g.drawImage(this.map, (-half - x) * k, (-half - z) * k, 2 * half * k, 2 * half * k)
    }
    const shade = g.createRadialGradient(0, 0, 43, 0, 0, 165)
    shade.addColorStop(0, 'rgba(0,0,0,.028)')
    shade.addColorStop(1, 'rgba(15,14,10,.52)')
    g.fillStyle = shade
    g.fillRect(-170, -170, 340, 340)
    for (const b of c.sites) {
      const X = (b.at[0] - x) * k,
        Z = (b.at[1] - z) * k
      if (Math.hypot(X, Z) > 150 || Math.hypot(X, Z) < 21) continue
      g.save()
      g.translate(X, Z)
      g.rotate(Math.PI * 0.25)
      g.fillStyle = '#ffdf93'
      g.fillRect(-6, -6, 12, 12)
      g.lineWidth = 3
      g.strokeStyle = '#51361b'
      g.strokeRect(-7, -7, 14, 14)
      g.restore()
    }
    g.rotate(dir * radians)
    const beam = g.createLinearGradient(0, 0, 0, -139)
    beam.addColorStop(0, '#ffde9382')
    beam.addColorStop(1, '#ffeeb200')
    g.fillStyle = beam
    g.beginPath()
    g.moveTo(0, 0)
    g.lineTo(-88, -139)
    g.lineTo(88, -139)
    g.fill()
    g.beginPath()
    g.moveTo(0, -24)
    g.lineTo(14, 18)
    g.lineTo(0, 11)
    g.lineTo(-14, 18)
    g.closePath()
    g.fillStyle = '#fff4d5'
    g.fill()
    g.lineWidth = 3
    g.strokeStyle = '#261907'
    g.stroke()
    g.restore()
    ring(g, 163, '#e1c58b', 3)
    ring(g, 171, '#eed49b99', 1.6)
    for (let i = 0; i < 48; i++) {
      g.rotate(TAU / 48)
      g.fillStyle = '#f8db9f'
      if (i % 12 === 0) g.fillRect(-2, 164, 4, 15)
      else g.fillRect(-0.9, 166, 1.8, 5)
    }
    g.textAlign = 'center'
    g.font = 'bold 32px "Songti SC",serif'
    g.fillText('北', 0, -119)
    if (c.extent) {
      // The map is north-up; this bar gives a horizontal plan distance.
      const m = [50, 100, 200, 500, 1000, 2000, 5000].filter((m) => m * k <= 112).pop() ?? 50
      const w = (m * k) / 2
      g.shadowColor = '#150e09'
      g.shadowBlur = 5
      g.strokeStyle = g.fillStyle = '#f8dfac'
      g.lineWidth = 3.4
      g.beginPath()
      g.moveTo(-w, 114)
      g.lineTo(-w, 124)
      g.lineTo(w, 124)
      g.lineTo(w, 114)
      g.stroke()
      g.font = '600 24px Georgia,serif'
      g.fillText(m >= 1000 ? m / 1000 + ' km' : m + ' m', 0, 107)
    }
    g.restore()
  }
}
