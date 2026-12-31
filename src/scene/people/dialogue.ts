import * as T from 'three'
import type { Site } from '../../types'
import clips from './lines.json'
import type { Action, Citizen, Cue } from './movement'

type Clip = (typeof clips)[keyof typeof clips]
type Part = { person: Citizen; line: string; clip: Clip }
type Candidate = { id: string; score: number; roles: Part[]; at: Action }
export type Line = Cue & {
  id: string
  key: string
  voice: Clip
  age: number
  label: string
  exchange: boolean
  left: number
  strength: number
}

const { abs, max, min, floor } = Math
const labels = {
  walk: '行人',
  stand: '守卫',
  sell: '店家',
  browse: '客人',
  inspect: '客人',
  saddle: '骑者',
  watch: '看客',
  dance: '舞者',
  row: '船家',
}
const woman = (p: Citizen) => ['skirt', 'shawl', 'lute', 'weaver'].includes(p.role)
const role = (person: Citizen, line: string) => {
  const key = (line + (woman(person) ? '-f' : '-m')) as keyof typeof clips
  const clip = clips[key]
  return clip ? { person, line: key, clip } : undefined
}
const toWord = (line: string) => parseInt(line || '0', 16) / 15
export function mouth(clip: Clip, local: number) {
  if (local < 0 || local >= clip.duration) return 0
  const q = local * 25,
    i = floor(q)
  const at = (k: number) =>
    0.26 * toWord(clip.mouth[k - 1]) +
    0.48 * toWord(clip.mouth[k]) +
    0.26 * toWord(clip.mouth[k + 1])
  return T.MathUtils.lerp(at(i), at(i + 1), q - i) * (0.85 + 0.12 * Math.sin(31 * local))
}

// Sample the same local clock as the audio player. These are coarticulated
// syllables, not a phoneme recognizer. With no alignments, fall back to RMS.
export function articulate(clip: Clip, age: number) {
  const text = clip.articulation
  if (!text || age < 0 || age >= clip.duration)
    return { mouth: mouth(clip, age), round: 0, seal: 0 }
  const q = age * 50,
    i = Math.floor(q)
  const sample = (k: number, slot: number) =>
    parseInt(text[k * 3 + slot] ?? (slot === 1 ? '8' : '0'), 16)
  const weight = (slot: number) => T.MathUtils.lerp(sample(i, slot), sample(i + 1, slot), q - i)
  return { mouth: weight(0) / 15, round: (weight(1) - 8) / 7, seal: weight(2) / 15 }
}

// One exchange owns the audible channel, even across a shot / a crowded
// market. Selection runs at 4 Hz. Gaze and lip envelopes run on scene time.
export class Street {
  riding = false
  private until = Infinity
  private last = -Infinity
  private next = -Infinity
  private turn = 0
  private start = 0
  private current?: Candidate
  private history = new Map<string, number>()
  private appearances = new WeakMap<Citizen, number>()
  private serial = 0
  private epoch = 0
  private soloClock = 0
  private soloHistory = new Map<string, number>()
  private previous = new T.Vector3()
  private forward = new T.Vector3()
  private right = new T.Vector3()
  private index = new Map<Citizen, Action>()
  speaking?: Line
  private cut = false
  constructor(
    private city: string,
    private sites: Pick<Site, 'at' | 'id'>[] = [],
  ) {}
  // A bridge or a market mentioned in a line must be nearby. Resolve the
  // landmark from this city's data so moving or removing it changes the cue.
  private near(at: Action, id: string, outer: number, inner = 0) {
    const place = this.sites.find((s) => s.id === id)
    if (!place) return false
    const dx = place.at[0] - at.x,
      dz = place.at[1] - at.z
    const d = dx * dx + dz * dz
    return d <= outer * outer && d >= inner * inner
  }
  reset(time: number, duration = Infinity) {
    this.until = time + duration
    this.next = time + (Number.isFinite(duration) ? 0.537 : 0.18)
    this.last = time
    this.cut = true
    this.current = this.speaking = undefined
    this.epoch++
    this.history.clear()
    this.appearances = new WeakMap()
  }
  private choose(t: number, eye: T.Vector3, speed: number, dark: boolean) {
    let best: Candidate | undefined
    const consider = (at: Action, priority: number, line: string, reply?: string) => {
      const lead = role(at.person, line)
      if (
        !lead ||
        (!reply && this.soloClock - (this.soloHistory.get(line) ?? -Infinity) < 24) ||
        t - (this.history.get(line) ?? -Infinity) < 33
      )
        return
      const wait = t - (this.appearances.get(at.person) ?? -Infinity)
      if (wait < 19) return
      const partner = at.partner && this.index.get(at.partner)
      const answer = reply && partner ? role(partner.person, reply) : undefined
      const need = lead.clip.duration + (answer?.clip.duration ?? 0) + (answer ? 0.424 : 0.068)
      if (t + need > this.until || (reply && !answer)) return
      const dx = at.x - eye.x,
        dz = at.z - eye.z,
        d = Math.sqrt(at.d2)
      const facing = (dx * this.forward.x + dz * this.forward.z) / max(0.16, d)
      if (facing < 0.21) return
      const score = priority + facing * 3.2 - 0.64 * d + (answer ? 1.04 : 0)
      if (score < 0 || (best && score <= best.score)) return
      best = { id: line, score, roles: answer ? [lead, answer] : [lead], at }
    }
    for (const at of this.index.values()) {
      const { person, task, trade, d2, partner } = at
      if (d2 > 11.9 ** 2 || abs(eye.y - at.y) > 4.3) continue
      if (at.convoy) {
        consider(at, 8.15, 'convoy')
        continue
      }
      if (task === 'walk') {
        if (d2 > 6.6 ** 2) continue
        if (this.riding && speed > 3.21 && d2 < 5.3 ** 2) consider(at, 7, 'ride')
        else if (d2 < 2.2 ** 2) consider(at, 3.8, 'pass')
        else if (partner && at.focus && (at.pause ?? 0) < 0.49) {
          // The call to wait comes from the one catching up.
          const gap =
            (at.focus.x - at.x) * Math.sin(at.yaw) + (at.focus.z - at.z) * Math.cos(at.yaw)
          if (gap > 0.29) consider(at, 3.6, 'meet')
        } else if (dark) consider(at, 2, 'quiet')
        else if (
          this.city === 'linan' &&
          (this.near(at, 'sudi', 186) || this.near(at, 'yujie', 127))
        )
          consider(at, 2.33, 'linan')
        else if (
          this.city === 'bianjing' &&
          (this.near(at, 'hongqiao', 61) || this.near(at, 'zhouqiao', 52))
        )
          consider(at, 2.33, 'bridge')
        else if (this.city === 'changan' && this.near(at, 'xishi', 1250, 132))
          consider(at, 2.1, 'headToMarket')
      }
      if (task === 'stand') consider(at, 3.77, person.seed < 0.5 ? 'watch' : 'capital')
      if (task === 'row') consider(at, 5.1, this.city === 'linan' ? 'lake' : 'river')
      if (task === 'watch' && dark) consider(at, 3.7, person.seed < 0.43 ? 'dancers' : 'lights')
      if (task === 'sell') consider(at, 2.39, trade === 5 ? 'teaCall' : 'stallCall')
      if (task !== 'inspect' && task !== 'browse') continue
      if (task === 'inspect') {
        consider(at, 8, 'potAsk', 'potAnswer')
        consider(at, 5.7, 'potLight', 'potCare')
      } else if (trade === 5) consider(at, 6.1, 'teaAsk', 'teaAnswer')
      else if (trade === 1 || trade === 6) consider(at, 5.66, 'fabricAsk', 'fabricAnswer')
      else if (trade === 0) consider(at, 5.73, 'fruitAsk', 'fruitAnswer')
      else if (trade === 7 || trade === 2) consider(at, 4, 'potLight', 'potCare')
    }
    this.next = t + 0.25
    if (!best) return
    this.current = best
    this.start = t
    this.turn = 0
    this.serial++
    if (!best.roles[1]) this.soloHistory.set(best.id, this.soloClock)
    this.history.set(best.id, t)
    for (const r of best.roles) this.appearances.set(r.person, t)
  }
  update(t: number, camera: T.Camera, actions: Action[], dark: boolean) {
    const eye = camera.position,
      dt = t - this.last
    const travel = this.previous.distanceTo(eye)
    const jump = dt < -0.0001 || dt > 0.633 || travel > max(4, dt * 27)
    if (dt > 0 && dt < 0.633) this.soloClock += dt
    const speed = !jump && dt > 0.001 ? travel / dt : 0
    if (jump && !this.cut) this.reset(t)
    this.cut = false
    this.previous.copy(eye)
    this.last = t
    this.forward.setFromMatrixColumn(camera.matrixWorld, 2).negate()
    this.right.setFromMatrixColumn(camera.matrixWorld, 0)
    this.index.clear()
    for (const item of actions) if (item.d2 < 18 * 18) this.index.set(item.person, item)
    this.speaking = undefined
    if (!this.current && t >= this.next) this.choose(t, eye, speed, dark)
    const scene = this.current
    if (!scene) return
    const role = scene.roles[this.turn]
    const here = this.index.get(role.person)
    const age = t - this.start
    if (!here || age > role.clip.duration) {
      if (here && scene.roles[this.turn + 1] && this.index.has(scene.roles[this.turn + 1].person)) {
        this.turn++
        this.start += role.clip.duration + 0.292
      } else {
        this.current = undefined
        this.next = t + (here ? 4.95 : 1.19)
      }
      return
    }
    if (age < 0) return
    const dx = here.x - eye.x,
      dz = here.z - eye.z,
      d = max(0.5, Math.hypot(dx, dz))
    const pan = (dx * this.right.x + dz * this.right.z) / d
    const strength = (1 - T.MathUtils.smoothstep(d, 8, 18)) / (1 + (d / 7.1) ** 2)
    const amplitude = mouth(role.clip, age)
    const listener = scene.roles[this.turn ? 0 : 1]?.person ?? here.partner
    const partner = listener && this.index.get(listener)
    this.speaking = {
      id: this.epoch + '/' + this.serial + '/' + this.turn,
      key: role.line,
      voice: role.clip,
      exchange: scene.roles.length > 1,
      label: here.convoy
        ? '驼夫'
        : here.task === 'browse' && this.turn === 1 && role.person.role === 'elder'
          ? '老者'
          : labels[here.task],
      age,
      speaker: role.person,
      listener,
      partner,
      x: here.x,
      z: here.z,
      eyeHeight: here.eyeHeight,
      ...articulate(role.clip, age),
      progress: min(1, age / role.clip.duration),
      beat:
        amplitude * 0.5 + mouth(role.clip, age - 0.164) * 0.3 + mouth(role.clip, age + 0.151) * 0.2,
      left: T.MathUtils.clamp(pan, -0.85, 0.85),
      strength,
    }
    return this.speaking
  }
}
