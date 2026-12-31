import type { Line } from './dialogue'
import bank from './street.mp3?url'

export type VoiceHost = {
  context: AudioContext
  input: AudioNode
  resume(): Promise<void>
  speaking(active: boolean): void
}

// The browser is only a player. The bank is local to the published site and
// is not fetched before the visitor turns the voices on. No mic, no API keys.
export class Voices {
  enabled = false
  private context?: AudioContext
  private audio?: AudioBuffer
  private source?: AudioBufferSourceNode
  private gain?: GainNode
  private pan?: StereoPannerNode
  private sourceKey = ''
  private when = 0
  private age = 0
  private last?: Line
  private loading?: Promise<void>
  private bridge?: VoiceHost
  private active = false
  constructor(
    private subtitles: HTMLElement,
    private unavailable: () => void,
    private host?: () => VoiceHost | undefined,
  ) {}
  get waiting() {
    return this.enabled && !this.audio
  }
  get activeSources() {
    return this.source ? 1 : 0
  }
  toggle() {
    this.enabled = !this.enabled
    if (!this.enabled) {
      this.stop()
      return
    }
    try {
      const bridge = (this.bridge ??= this.host?.())
      if (this.host && !bridge) throw Error('Shared voice context unavailable')
      const context = (this.context = bridge?.context ?? this.context ?? new AudioContext())
      if (!this.gain) {
        this.gain = context.createGain()
        this.pan = context.createStereoPanner()
        this.gain.connect(this.pan)
        if (bridge) this.pan.connect(bridge.input)
        else this.pan.connect(context.destination)
      }
      void Promise.resolve(bridge ? bridge.resume() : context.resume()).catch(() => this.fail())
      if (!this.audio && !this.loading) {
        this.loading = fetch(bank, { signal: AbortSignal.timeout(12000) })
          .then((r) => {
            if (!r.ok) throw Error('Voice bank ' + r.status)
            return r.arrayBuffer()
          })
          .then((data) => context.decodeAudioData(data))
          .then((buffer) => {
            this.audio = buffer
          })
          .catch(() => this.fail())
          .finally(() => {
            this.loading = undefined
          })
      }
      return this.loading
    } catch {
      this.fail()
    }
  }
  private fail() {
    if (this.enabled) {
      this.enabled = false
      this.stop()
      this.unavailable()
    }
  }
  stop() {
    this.stopSource()
    this.setSpeaking(false)
  }
  private stopSource() {
    if (this.source) {
      this.source.stop()
      this.source.disconnect()
      this.source = undefined
    }
    this.sourceKey = ''
  }
  private setSpeaking(active: boolean) {
    if (this.active === active) return
    this.active = active
    this.bridge?.speaking(active)
  }
  update(line: Line | undefined, paused: boolean) {
    const key = line?.id
    if (key !== this.last?.id || line?.voice !== this.last?.voice) {
      this.subtitles.hidden = !line
      if (line) {
        this.subtitles.querySelector('span')!.textContent = line.label
        this.subtitles.querySelector('b')!.textContent = line.voice.words
      }
    }
    this.last = line
    const ctx = this.context
    const hidden = typeof document !== 'undefined' && document.hidden
    if (!ctx || !this.audio || !this.enabled || !line || paused || hidden) {
      this.stop()
      return
    }
    const now = ctx.currentTime
    if (this.sourceKey !== line.id || Math.abs(now - this.when + this.age - line.age) > 0.153) {
      this.stopSource()
      const remaining = line.voice.duration - line.age
      if (remaining < 0.055) {
        this.setSpeaking(false)
        return
      }
      this.when = now
      this.age = line.age
      this.sourceKey = line.id
      this.source = ctx.createBufferSource()
      this.source.buffer = this.audio
      this.source.connect(this.gain!)
      this.source.start(now, line.voice.start + line.age, remaining)
    }
    this.gain!.gain.setTargetAtTime(0.89 * line.strength, now, 0.054)
    this.pan!.pan.setTargetAtTime(line.left, now, 0.077)
    this.setSpeaking(true)
  }
}
