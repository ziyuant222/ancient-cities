import {
  AMBIENT_LAYERS,
  DUCK_ATTACK,
  DUCK_LEVEL,
  DUCK_RELEASE,
  ambientTargets,
  groundAttenuation,
  hoofCadence,
  hoofGain,
  musicTargets,
  sampleRegions,
  type AmbientLayer,
  type GroundLike,
  type RegionWeights,
} from './regions'
import {
  defaultStorage,
  loadPreferences,
  savePreferences,
  type SoundLayer,
  type SoundPreferences,
  type SoundStorage,
} from './preferences'

export type AudioFrame = {
  x: number
  z: number
  height: number
  night: number
  speed: number
  riding: boolean
  paused?: boolean
  hidden?: boolean
}

export type VoiceHost = {
  context: AudioContext
  input: AudioNode
  resume(): Promise<void>
  speaking(active: boolean): void
}

export type SoundSnapshot = SoundPreferences & {
  unlocked: boolean
  failed: string[]
  layers: Record<AmbientLayer, number>
}

type MediaLike = {
  src: string
  preload: string
  loop: boolean
  paused?: boolean
  ended?: boolean
  currentTime?: number
  play(): Promise<void> | void
  pause(): void
  addEventListener(type: string, listener: () => void): void
  removeEventListener(type: string, listener: () => void): void
}

type FetchResponseLike = {
  ok: boolean
  status?: number
  arrayBuffer(): Promise<ArrayBuffer>
}

type FetchLike = (url: string, init?: { signal?: AbortSignal }) => Promise<FetchResponseLike>

export type SoundscapeOptions = {
  createContext?: () => AudioContext
  media?: (src: string) => MediaLike
  fetch?: FetchLike
  storage?: SoundStorage | null
  baseUrl?: string
  onError?: (layer: string, error?: unknown) => void
}

type MusicKey = 'day' | 'night'
type MediaMeta =
  | { id: string; file: string; bus: 'music'; music: MusicKey }
  | { id: string; file: string; bus: 'ambient'; layer: AmbientLayer }

const MEDIA_META: Record<string, MediaMeta> = {
  'music-day': { id: 'music-day', file: 'bgm-day.mp3', bus: 'music', music: 'day' },
  'music-night': { id: 'music-night', file: 'bgm-night.mp3', bus: 'music', music: 'night' },
  'amb-market': { id: 'amb-market', file: 'amb-market.mp3', bus: 'ambient', layer: 'market' },
  'amb-street': { id: 'amb-street', file: 'amb-street.mp3', bus: 'ambient', layer: 'street' },
  'amb-woods': { id: 'amb-woods', file: 'amb-woods.mp3', bus: 'ambient', layer: 'woods' },
  'amb-water': { id: 'amb-water', file: 'amb-water.mp3', bus: 'ambient', layer: 'water' },
  'amb-night': { id: 'amb-night', file: 'amb-night.mp3', bus: 'ambient', layer: 'night' },
}

const HOOF_FILE = 'hoof.mp3'
const HOOF_OFFSETS = [0, 0.32, 0.64, 0.96]
const HOOF_DURATION = 0.26
const HOOF_RATES = [0.97, 1.03, 0.99, 1.05]

const MEDIA_START_THRESHOLD = 0.01
const MEDIA_STOP_HOLD = 4
const REGION_INTERVAL = 0.25
const MUSIC_FADE_OUT = 0.65
const MUSIC_FADE_IN = 0.9
const MUSIC_REPEAT_GAP = 6
const AMBIENT_FADE_OUT = 1.2
const AMBIENT_FADE_IN = 1.8
const AMBIENT_FADE_TC = 2.0
const VOLUME_TC = 0.12
const MASTER_TC = 0.2

type MediaEntry = {
  id: string
  file: string
  bus: 'music' | 'ambient'
  layer?: AmbientLayer
  music?: MusicKey
  el: MediaLike
  source: MediaElementAudioSourceNode
  playing: boolean
  ready: boolean
  playRequest: number
  failed: boolean
  blocked: boolean
  silentSince: number | null
  errorListener: () => void
  endedListener?: () => void
  replayAt?: number
}

type Foreground = {
  current?: string
  fadingOutUntil?: number
  target: number
  fadeOut: number
  fadeIn: number
}

type GainRamp = { from: number; to: number; start: number; end: number }

const EMPTY_WEIGHTS: RegionWeights = {
  market: 0,
  street: 0.1,
  woods: 0,
  water: 0,
  night: 0,
}

const clamp01 = (value: number) => Math.min(1, Math.max(0, value))

/**
 * One AudioContext owns the whole soundscape: day/night music,
 * region-mixed ambience, speed-driven hoofbeats and the existing street voices.
 * Audio is created only after an explicit gesture, loads lazily per region and
 * never blocks rendering when a file or context fails.
 */
export class Soundscape {
  onChange?: (snapshot: SoundSnapshot) => void

  private prefs: SoundPreferences
  private storage: SoundStorage | null
  private createContext: () => AudioContext
  private mediaFactory: (src: string) => MediaLike
  private fetchImpl?: FetchLike
  private baseUrl: string
  private onError?: (layer: string, error?: unknown) => void

  private context?: AudioContext
  private ownedNodes: AudioNode[] = []
  private mixBus?: GainNode
  private masterGain?: GainNode
  private limiter?: DynamicsCompressorNode
  private musicBus?: GainNode
  private musicDay?: GainNode
  private musicNight?: GainNode
  private musicVolume?: GainNode
  private duckGain?: GainNode
  private ambientBus?: GainNode
  private ambientVolume?: GainNode
  private ambientGains: Partial<Record<AmbientLayer, GainNode>> = {}
  private hoofGainNode?: GainNode
  private voiceInput?: GainNode
  private voiceVolume?: GainNode

  private media = new Map<string, MediaEntry>()
  private failed = new Set<string>()
  private layerTargets: Record<AmbientLayer, number> = {
    market: 0,
    street: 0,
    woods: 0,
    water: 0,
    night: 0,
  }
  private lastGainTargets: Record<string, number> = {}
  private ramps: Record<string, GainRamp> = {}
  private musicChoice: MusicKey = 'day'
  private ambientChoice?: AmbientLayer
  private musicForeground: Foreground = {
    target: 1,
    fadeOut: MUSIC_FADE_OUT,
    fadeIn: MUSIC_FADE_IN,
  }
  private ambientForeground: Foreground = {
    target: 0,
    fadeOut: AMBIENT_FADE_OUT,
    fadeIn: AMBIENT_FADE_IN,
  }

  private ground?: GroundLike
  private cityId = ''
  private lastFrame?: AudioFrame
  private rawWeights: RegionWeights = { ...EMPTY_WEIGHTS }
  private regionValid = false
  private lastRegionAt = -Infinity
  private lastRegionX = NaN
  private lastRegionZ = NaN
  private lastRegionNight = NaN

  private hidden = false
  private focused = true
  private paused = false
  private suspended = true
  private speaking = false
  private disposed = false

  private hoofState: 'idle' | 'loading' | 'ready' | 'failed' = 'idle'
  private hoofBuffer?: AudioBuffer
  private hoofActive = new Set<AudioBufferSourceNode>()
  private hoofVariant = 0
  private nextHoofAt = 0

  constructor(options: SoundscapeOptions = {}) {
    this.storage = options.storage === undefined ? defaultStorage() : options.storage
    this.prefs = loadPreferences(this.storage)
    // Autoplay policy: every visit starts silent and locked. Layer choices and
    // volumes persist, but the master switch always waits for a fresh gesture.
    this.prefs.master = false
    this.createContext =
      options.createContext ??
      (() => {
        const Ctor = (globalThis as { AudioContext?: typeof AudioContext }).AudioContext
        if (!Ctor) throw Error('Web Audio unavailable')
        return new Ctor()
      })
    this.mediaFactory =
      options.media ??
      ((src) => {
        const Ctor = (globalThis as { Audio?: typeof Audio }).Audio
        if (!Ctor) throw Error('HTMLAudioElement unavailable')
        const el = new Ctor()
        el.preload = 'none'
        el.src = src
        return el as unknown as MediaLike
      })
    this.fetchImpl = options.fetch
    this.baseUrl =
      options.baseUrl ?? (typeof document !== 'undefined' ? document.baseURI : 'http://localhost/')
    this.onError = options.onError
  }

  get preferences(): SoundPreferences {
    return { ...this.prefs }
  }

  get unlocked() {
    return !!this.context && !this.disposed
  }

  get voiceHost(): VoiceHost | undefined {
    if (!this.context || !this.voiceInput || this.disposed) return undefined
    return {
      context: this.context,
      input: this.voiceInput,
      resume: () => {
        if (!this.context || this.suspended || this.disposed) return Promise.resolve()
        try {
          return Promise.resolve(this.context.resume()).catch(() => {})
        } catch {
          return Promise.resolve()
        }
      },
      speaking: (active) => this.duck(active),
    }
  }

  snapshot(): SoundSnapshot {
    return {
      ...this.prefs,
      unlocked: this.unlocked,
      failed: [...this.failed],
      layers: { ...this.layerTargets },
    }
  }

  /** Read-only JSON-safe state for the DEV-only window.sound() probe. */
  diagnostics() {
    const frame = this.lastFrame
    const weights =
      this.ground && frame
        ? sampleRegions(this.ground, frame.x, frame.z, frame.night)
        : { ...this.rawWeights }
    const predicted = frame
      ? ambientTargets(weights, frame.height, this.ambientChoice)
      : { ...EMPTY_WEIGHTS }
    const zoneOrder: (keyof RegionWeights)[] = ['market', 'water', 'woods', 'night', 'street']
    let zone: keyof RegionWeights | 'quiet' = 'quiet'
    let best = 0.12
    for (const key of zoneOrder) {
      if (weights[key] > best) {
        best = weights[key]
        zone = key
      }
    }
    const media = [...this.media.values()].map((entry) => ({
      id: entry.id,
      file: entry.file,
      playing: entry.playing,
      paused: entry.el.paused ?? !entry.playing,
      failed: entry.failed,
      blocked: entry.blocked,
    }))
    return {
      preferences: { ...this.prefs },
      lifecycle: {
        unlocked: this.unlocked,
        contextState: this.context?.state ?? 'none',
        suspended: this.suspended,
        hidden: this.hidden,
        focused: this.focused,
        paused: this.paused,
      },
      sources: {
        hoof: this.hoofActive.size,
        media: media.filter((entry) => entry.playing).length,
      },
      score: {
        night: this.lastFrame?.night ?? 0,
        dayGain: this.musicDay?.gain.value ?? 0,
        nightGain: this.musicNight?.gain.value ?? 0,
        dayTarget: this.lastGainTargets['music:day'] ?? null,
        nightTarget: this.lastGainTargets['music:night'] ?? null,
        duckGain: this.duckGain?.gain.value ?? 1,
        duckTarget: this.speaking ? DUCK_LEVEL : 1,
        speaking: this.speaking,
      },
      region: {
        city: this.cityId,
        x: this.lastFrame?.x ?? null,
        z: this.lastFrame?.z ?? null,
        height: this.lastFrame?.height ?? null,
        speed: this.lastFrame?.speed ?? null,
        riding: this.lastFrame?.riding ?? false,
        zone,
        weights,
        ambient: { ...this.layerTargets },
        predicted,
      },
      media,
      failed: [...this.failed],
      hoofState: this.hoofState,
    }
  }

  private notify() {
    try {
      this.onChange?.(this.snapshot())
    } catch {
      // A UI listener must never break scheduling.
    }
  }

  private fail(layer: string, error?: unknown) {
    if (this.failed.has(layer)) return
    this.failed.add(layer)
    try {
      this.onError?.(layer, error)
    } catch {
      // Keep failures isolated to the layer.
    }
    this.notify()
  }

  private resolve(file: string) {
    try {
      return new URL('audio/' + file, this.baseUrl).href
    } catch {
      return 'audio/' + file
    }
  }

  private track<T extends AudioNode>(node: T) {
    this.ownedNodes.push(node)
    return node
  }

  private ensureContext() {
    if (this.disposed) return undefined
    if (this.context) return this.context
    let context: AudioContext
    try {
      context = this.createContext()
    } catch (error) {
      this.fail('context', error)
      return undefined
    }
    this.context = context
    try {
      this.buildGraph(context)
    } catch (error) {
      this.context = undefined
      this.ownedNodes = []
      try {
        void context.close().catch(() => {})
      } catch {
        // Ignore close failures on a broken context.
      }
      this.fail('context', error)
      return undefined
    }
    return context
  }

  private buildGraph(context: AudioContext) {
    const mix = this.track(context.createGain())
    mix.gain.value = 1
    const master = this.track(context.createGain())
    master.gain.value = 0
    const limiter = this.track(context.createDynamicsCompressor())
    limiter.threshold.value = -12
    limiter.knee.value = 8
    limiter.ratio.value = 8
    limiter.attack.value = 0.005
    limiter.release.value = 0.22
    mix.connect(master)
    master.connect(limiter)
    limiter.connect(context.destination)

    const musicBus = this.track(context.createGain())
    musicBus.gain.value = 1
    const musicVolume = this.track(context.createGain())
    musicVolume.gain.value = this.prefs.music ? this.prefs.musicVolume : 0
    const duck = this.track(context.createGain())
    duck.gain.value = 1
    const musicDay = this.track(context.createGain())
    musicDay.gain.value = 0
    const musicNight = this.track(context.createGain())
    musicNight.gain.value = 0
    musicDay.connect(musicBus)
    musicNight.connect(musicBus)
    musicBus.connect(musicVolume)
    musicVolume.connect(duck)
    duck.connect(mix)

    const ambientBus = this.track(context.createGain())
    ambientBus.gain.value = 1
    const ambientVolume = this.track(context.createGain())
    ambientVolume.gain.value = this.prefs.ambient ? this.prefs.ambientVolume : 0
    ambientBus.connect(ambientVolume)
    ambientVolume.connect(mix)
    const ambientGains: Partial<Record<AmbientLayer, GainNode>> = {}
    for (const layer of AMBIENT_LAYERS) {
      const gain = this.track(context.createGain())
      gain.gain.value = 0
      gain.connect(ambientBus)
      ambientGains[layer] = gain
    }
    const hoofGainNode = this.track(context.createGain())
    hoofGainNode.gain.value = 0
    hoofGainNode.connect(ambientBus)

    const voiceInput = this.track(context.createGain())
    voiceInput.gain.value = 1
    const voiceVolume = this.track(context.createGain())
    voiceVolume.gain.value = this.prefs.voice ? this.prefs.voiceVolume : 0
    voiceInput.connect(voiceVolume)
    voiceVolume.connect(mix)

    this.mixBus = mix
    this.masterGain = master
    this.limiter = limiter
    this.musicBus = musicBus
    this.musicDay = musicDay
    this.musicNight = musicNight
    this.musicVolume = musicVolume
    this.duckGain = duck
    this.ambientBus = ambientBus
    this.ambientVolume = ambientVolume
    this.ambientGains = ambientGains
    this.hoofGainNode = hoofGainNode
    this.voiceInput = voiceInput
    this.voiceVolume = voiceVolume
    this.lastGainTargets = { 'music:day': 0, 'music:night': 0 }
  }

  private canRun() {
    return (
      !!this.context &&
      !this.disposed &&
      this.prefs.master &&
      !this.hidden &&
      this.focused &&
      !this.paused &&
      !this.suspended
    )
  }

  private currentFrame(): AudioFrame {
    return (
      this.lastFrame ?? {
        x: 0,
        z: 0,
        height: 0,
        night: 0,
        speed: 0,
        riding: false,
      }
    )
  }

  private updateLifecycle() {
    const context = this.context
    if (!context || this.disposed) return
    const shouldSuspend = !(this.prefs.master && !this.hidden && this.focused && !this.paused)
    if (shouldSuspend && !this.suspended) {
      this.suspended = true
      const now = context.currentTime
      this.stopHoofSources()
      this.pauseAllMedia()
      this.masterGain?.gain.setTargetAtTime(0, now, 0.06)
      try {
        void context.suspend().catch(() => {})
      } catch {
        // Ignore a suspended/closed context.
      }
    } else if (!shouldSuspend && this.suspended) {
      this.suspended = false
      const now = context.currentTime
      try {
        void context.resume().catch((error) => this.fail('context', error))
      } catch {
        // Resume is retried on the next explicit gesture.
      }
      this.masterGain?.gain.setTargetAtTime(1, now, MASTER_TC)
      this.applyFrame(now, this.currentFrame(), true)
    }
  }

  async unlock() {
    if (this.disposed) return
    const context = this.ensureContext()
    if (!context) return
    for (const entry of this.media.values()) entry.blocked = false
    this.updateLifecycle()
    if (!this.suspended) {
      try {
        await context.resume()
      } catch (error) {
        this.fail('context', error)
        return
      }
      const now = context.currentTime
      this.masterGain?.gain.setTargetAtTime(1, now, MASTER_TC)
      this.applyFrame(now, this.currentFrame(), true)
    }
    this.notify()
  }

  setMaster(on: boolean) {
    if (this.disposed) return
    if (this.prefs.master === on) {
      if (on) void this.unlock()
      return
    }
    this.prefs.master = on
    savePreferences(this.storage, this.prefs)
    if (on) {
      if (this.hoofState === 'failed') this.hoofState = 'idle'
      this.failed.delete('context')
      for (const entry of this.media.values()) entry.blocked = false
      const context = this.ensureContext()
      if (context) this.updateLifecycle()
    } else {
      this.updateLifecycle()
    }
    this.notify()
  }

  toggleMaster() {
    this.setMaster(!this.prefs.master)
    return this.prefs.master
  }

  setLayer(layer: SoundLayer, on: boolean) {
    if (this.disposed || this.prefs[layer] === on) return
    this.prefs[layer] = on
    savePreferences(this.storage, this.prefs)
    const context = this.context
    if (context) {
      const now = context.currentTime
      this.applyVolumes(now)
      if (!on) {
        if (layer === 'music') {
          this.pauseMediaWhere((entry) => entry.bus === 'music')
          this.resetForeground(this.musicForeground)
        } else if (layer === 'ambient') {
          for (const ambient of AMBIENT_LAYERS) {
            this.ambientGains[ambient]?.gain.setTargetAtTime(0, now, VOLUME_TC)
            this.lastGainTargets['amb:' + ambient] = 0
          }
          this.hoofGainNode?.gain.setTargetAtTime(0, now, VOLUME_TC)
          this.lastGainTargets.hoof = 0
          this.stopHoofSources()
          this.pauseMediaWhere((entry) => entry.bus === 'ambient')
          this.resetForeground(this.ambientForeground)
        }
      } else {
        for (const entry of this.media.values()) {
          if (
            (layer === 'music' && entry.bus === 'music') ||
            (layer === 'ambient' && entry.bus === 'ambient')
          )
            entry.blocked = false
        }
        if (this.canRun()) this.applyFrame(now, this.currentFrame(), true)
      }
    }
    this.notify()
  }

  setVolume(layer: SoundLayer, value: number) {
    if (this.disposed) return
    const next = clamp01(Number(value))
    if (!Number.isFinite(next)) return
    const key = (layer + 'Volume') as 'musicVolume' | 'ambientVolume' | 'voiceVolume'
    if (this.prefs[key] === next) return
    this.prefs[key] = next
    savePreferences(this.storage, this.prefs)
    if (this.context) this.applyVolumes(this.context.currentTime)
    this.notify()
  }

  private applyVolumes(now: number) {
    this.musicVolume?.gain.setTargetAtTime(
      this.prefs.music ? this.prefs.musicVolume : 0,
      now,
      VOLUME_TC,
    )
    this.ambientVolume?.gain.setTargetAtTime(
      this.prefs.ambient ? this.prefs.ambientVolume : 0,
      now,
      VOLUME_TC,
    )
    this.voiceVolume?.gain.setTargetAtTime(
      this.prefs.voice ? this.prefs.voiceVolume : 0,
      now,
      VOLUME_TC,
    )
  }

  setCity(city: { id?: string; theme?: string } | string, ground: GroundLike | null) {
    if (this.disposed) return
    this.cityId = typeof city === 'string' ? city : (city?.id ?? '')
    this.ground = ground ?? undefined
    this.regionValid = false
    this.stopHoofSources()
    this.nextHoofAt = 0
  }

  setHidden(hidden: boolean) {
    if (this.disposed || this.hidden === hidden) return
    this.hidden = hidden
    this.updateLifecycle()
  }

  setFocused(focused: boolean) {
    if (this.disposed || this.focused === focused) return
    this.focused = focused
    this.updateLifecycle()
  }

  setPaused(paused: boolean) {
    if (this.disposed || this.paused === paused) return
    this.paused = paused
    this.updateLifecycle()
  }

  update(frame: AudioFrame) {
    if (this.disposed) return
    this.lastFrame = { ...frame }
    let changed = false
    if (typeof frame.paused === 'boolean' && frame.paused !== this.paused) {
      this.paused = frame.paused
      changed = true
    }
    if (typeof frame.hidden === 'boolean' && frame.hidden !== this.hidden) {
      this.hidden = frame.hidden
      changed = true
    }
    if (!this.context) return
    if (changed) this.updateLifecycle()
    if (!this.canRun()) return
    this.applyFrame(this.context.currentTime, this.lastFrame)
  }

  private applyFrame(now: number, frame: AudioFrame, force = false) {
    const context = this.context
    if (!context || !this.canRun()) return
    const night = clamp01(frame.night)
    const moved =
      !Number.isFinite(this.lastRegionX) ||
      !Number.isFinite(this.lastRegionZ) ||
      Math.hypot(frame.x - this.lastRegionX, frame.z - this.lastRegionZ) > 1.5
    const nightChanged =
      !Number.isFinite(this.lastRegionNight) || Math.abs(night - this.lastRegionNight) > 0.02
    if (
      force ||
      !this.regionValid ||
      moved ||
      nightChanged ||
      now - this.lastRegionAt >= REGION_INTERVAL
    ) {
      this.rawWeights = this.ground
        ? sampleRegions(this.ground, frame.x, frame.z, night)
        : { ...EMPTY_WEIGHTS }
      this.lastRegionAt = now
      this.lastRegionX = frame.x
      this.lastRegionZ = frame.z
      this.lastRegionNight = night
      this.regionValid = true
    }

    const ambient = ambientTargets(this.rawWeights, frame.height, this.ambientChoice)
    this.ambientChoice = AMBIENT_LAYERS.find(
      (layer) => layer !== 'street' && ambient[layer] > MEDIA_START_THRESHOLD,
    )
    const wind = this.prefs.ambient ? ambient.street : 0
    this.layerTargets.street = wind
    if (Math.abs(wind - (this.lastGainTargets['amb:street'] ?? -1)) > 0.008) {
      this.ambientGains.street?.gain.setTargetAtTime(wind, now, AMBIENT_FADE_TC)
      this.lastGainTargets['amb:street'] = wind
    }
    this.syncMedia('amb-street', wind, now)
    this.syncForeground(
      this.ambientForeground,
      this.prefs.ambient && this.ambientChoice ? 'amb-' + this.ambientChoice : undefined,
      this.ambientChoice ? ambient[this.ambientChoice] : 0,
      now,
    )

    const score = musicTargets(night, this.musicChoice)
    this.musicChoice = score.day ? 'day' : 'night'
    this.syncForeground(
      this.musicForeground,
      this.prefs.music ? 'music-' + this.musicChoice : undefined,
      1,
      now,
    )

    this.applyHooves(now, frame)
  }

  /** Finite, sequential handoff: even late play promises cannot start a second foreground. */
  private syncForeground(
    group: Foreground,
    desired: string | undefined,
    target: number,
    now: number,
  ) {
    group.target = target
    if (group.current && group.current !== desired) {
      const old = this.media.get(group.current)
      if (old?.replayAt !== undefined) {
        // The composition already ended: cancel its pending repeat, not a new
        // song selected during the gap, and do not fade an already-silent source.
        old.replayAt = undefined
        this.resetForeground(group)
      }
    }
    if (group.fadingOutUntil !== undefined) {
      if (now < group.fadingOutUntil) return
      const old = group.current && this.media.get(group.current)
      if (old) this.pauseMedia(old)
      this.resetForeground(group)
    }
    if (group.current && group.current !== desired) {
      this.rampMedia(group.current, 0, now, group.fadeOut)
      group.fadingOutUntil = now + group.fadeOut
      return
    }
    if (!desired) return
    group.current = desired
    this.syncMedia(desired, target, now)
    const entry = this.media.get(desired)
    if (entry?.ready && entry.playing) this.rampMedia(desired, target, now, group.fadeIn)
  }

  private resetForeground(group: Foreground) {
    group.current = undefined
    group.fadingOutUntil = undefined
  }

  private foregroundFor(entry: MediaEntry) {
    return entry.bus === 'music'
      ? this.musicForeground
      : entry.layer !== 'street'
        ? this.ambientForeground
        : undefined
  }

  private rampMedia(id: string, target: number, now: number, duration: number) {
    const meta = MEDIA_META[id]
    if (!meta) return
    const key = meta.bus === 'music' ? 'music:' + meta.music : 'amb:' + meta.layer
    const gain =
      meta.bus === 'music'
        ? meta.music === 'day'
          ? this.musicDay
          : this.musicNight
        : this.ambientGains[meta.layer]
    if (!gain) return
    const previous = this.ramps[id]
    if (duration > 0 && previous && Math.abs(previous.to - target) <= 0.008) return
    // Track our finite ramps explicitly: AudioParam.value can be the scheduled
    // endpoint in mocks, and cancelScheduledValues alone does not hold a ramp.
    const progress = previous
      ? clamp01((now - previous.start) / Math.max(0.000001, previous.end - previous.start))
      : 1
    const held = previous ? previous.from + (previous.to - previous.from) * progress : 0
    gain.gain.cancelScheduledValues(now)
    gain.gain.setValueAtTime(duration ? held : target, now)
    if (duration) gain.gain.linearRampToValueAtTime(target, now + duration)
    this.ramps[id] = { from: duration ? held : target, to: target, start: now, end: now + duration }
    this.lastGainTargets[key] = target
    if (meta.bus === 'ambient') this.layerTargets[meta.layer] = target
  }

  private syncMedia(id: string, target: number, now: number) {
    const meta = MEDIA_META[id]
    if (!meta) return
    let entry = this.media.get(id)
    if (target > MEDIA_START_THRESHOLD) {
      if (entry?.failed || this.failed.has(id)) return
      if (!entry) entry = this.createMedia(id)
      if (!entry) return
      if (entry.replayAt !== undefined) {
        if (now < entry.replayAt) return
        entry.replayAt = undefined
      }
      entry.silentSince = null
      if (!entry.playing) this.playMedia(entry)
    } else if (entry) {
      if (entry.silentSince === null) entry.silentSince = now
      if (entry.playing && now - (entry.silentSince ?? now) >= MEDIA_STOP_HOLD) {
        this.pauseMedia(entry)
      }
    }
  }

  private createMedia(id: string) {
    const context = this.context
    const meta = MEDIA_META[id]
    if (!context || !meta) return undefined
    const url = this.resolve(meta.file)
    let el: MediaLike
    try {
      el = this.mediaFactory(url)
      el.preload = 'none'
      el.loop = meta.bus === 'ambient'
      if (!el.src) el.src = url
    } catch (error) {
      this.fail(id, error)
      return undefined
    }
    const errorListener = () => this.failMedia(id, Error('media error'))
    let source: MediaElementAudioSourceNode
    try {
      el.addEventListener('error', errorListener)
      source = context.createMediaElementSource(el as unknown as HTMLMediaElement)
      const bus =
        meta.bus === 'music'
          ? meta.music === 'day'
            ? this.musicDay
            : this.musicNight
          : this.ambientGains[meta.layer]
      if (!bus) throw Error('missing audio bus for ' + id)
      source.connect(bus)
    } catch (error) {
      this.failMedia(id, error)
      return undefined
    }
    const entry: MediaEntry = {
      id,
      file: meta.file,
      bus: meta.bus,
      layer: meta.bus === 'ambient' ? meta.layer : undefined,
      music: meta.bus === 'music' ? meta.music : undefined,
      el,
      source,
      playing: false,
      ready: false,
      playRequest: 0,
      failed: false,
      blocked: false,
      silentSince: null,
      errorListener,
    }
    this.media.set(id, entry)
    return entry
  }

  private playMedia(entry: MediaEntry) {
    if (entry.failed || entry.playing || entry.blocked || !this.canRun()) return
    entry.playing = true
    const request = ++entry.playRequest
    try {
      if (entry.bus === 'music') {
        this.clearEndedListener(entry)
        // Interrupted music resumes its position; only a completed composition
        // starts over, with no assumption about the duration of its source file.
        if (entry.el.ended) entry.el.currentTime = 0
        entry.endedListener = () => {
          if (
            this.disposed ||
            request !== entry.playRequest ||
            !entry.playing ||
            !entry.el.ended ||
            this.musicForeground.current !== entry.id
          )
            return
          entry.replayAt = this.context!.currentTime + MUSIC_REPEAT_GAP
          this.pauseMedia(entry)
        }
        entry.el.addEventListener('ended', entry.endedListener)
      }
      const result = entry.el.play()
      Promise.resolve(result).then(
        () => {
          if (this.disposed || request !== entry.playRequest || !entry.playing || !this.canRun())
            return
          entry.ready = true
          const group = this.foregroundFor(entry)
          if (group?.current === entry.id && group.fadingOutUntil === undefined) {
            // A slow load must not consume its fade while silent and then enter at full gain.
            this.rampMedia(entry.id, group.target, this.context!.currentTime, group.fadeIn)
          }
        },
        (error) => {
          // pause() rejects a pending play; its result cannot fail a later play.
          if (!this.disposed && request === entry.playRequest) this.mediaFailed(entry, error)
        },
      )
    } catch (error) {
      this.mediaFailed(entry, error)
    }
  }

  private clearEndedListener(entry: MediaEntry) {
    if (!entry.endedListener) return
    try {
      entry.el.removeEventListener('ended', entry.endedListener)
    } catch {
      // Ignore listener removal failures on a released media element.
    }
    entry.endedListener = undefined
  }

  private mediaFailed(entry: MediaEntry, error: unknown) {
    this.clearEndedListener(entry)
    if (entry.failed) return
    if ((error as { name?: string })?.name === 'NotAllowedError') {
      entry.playing = false
      entry.blocked = true
      return
    }
    this.failMedia(entry.id, error)
  }

  private failMedia(id: string, error: unknown) {
    const entry = this.media.get(id)
    if (entry && !entry.failed) {
      this.clearEndedListener(entry)
      entry.failed = true
      entry.playing = false
      try {
        entry.el.pause()
      } catch {
        // Ignore pause failures.
      }
      try {
        entry.source.disconnect()
      } catch {
        // Already disconnected.
      }
    }
    this.fail(id, error)
  }

  private pauseMedia(entry: MediaEntry) {
    // EOF may precede delivery of its queued ended event. Preserve that gap even
    // if a hide/pause/master gesture invalidates the old listener first.
    if (entry.bus === 'music' && entry.playing && entry.el.ended && entry.replayAt === undefined) {
      entry.replayAt = (this.context?.currentTime ?? 0) + MUSIC_REPEAT_GAP
    }
    this.clearEndedListener(entry)
    if (this.foregroundFor(entry)) this.rampMedia(entry.id, 0, this.context?.currentTime ?? 0, 0)
    entry.ready = false
    if (!entry.playing) return
    entry.playing = false
    entry.playRequest++
    try {
      entry.el.pause()
    } catch {
      // Ignore pause failures.
    }
  }

  private pauseAllMedia() {
    for (const entry of this.media.values()) this.pauseMedia(entry)
    this.resetForeground(this.musicForeground)
    this.resetForeground(this.ambientForeground)
  }

  private pauseMediaWhere(match: (entry: MediaEntry) => boolean) {
    for (const entry of this.media.values()) if (match(entry)) this.pauseMedia(entry)
  }

  private duck(active: boolean) {
    if (this.speaking === active) return
    this.speaking = active
    const context = this.context
    if (!context || !this.duckGain) return
    this.duckGain.gain.setTargetAtTime(
      active ? DUCK_LEVEL : 1,
      context.currentTime,
      active ? DUCK_ATTACK : DUCK_RELEASE,
    )
  }

  private applyHooves(now: number, frame: AudioFrame) {
    const cadence = frame.riding ? hoofCadence(frame.speed) : 0
    const active = this.prefs.ambient && this.canRun() && cadence > 0
    if (this.hoofGainNode) {
      const target = active ? hoofGain(frame.speed) * groundAttenuation(frame.height) : 0
      const last = this.lastGainTargets.hoof
      if (last === undefined || Math.abs(target - last) > 0.01) {
        this.hoofGainNode.gain.setTargetAtTime(target, now, 0.12)
        this.lastGainTargets.hoof = target
      }
    }
    if (!active) {
      this.stopHoofSources()
      this.nextHoofAt = 0
      return
    }
    this.ensureHoofBuffer()
    if (this.hoofState !== 'ready' || !this.hoofBuffer) return
    const lookahead = 0.08
    if (!this.nextHoofAt || this.nextHoofAt < now - 0.25) this.nextHoofAt = now + 0.03
    let guard = 0
    while (this.nextHoofAt <= now + lookahead && guard++ < 8) {
      this.playHoof(Math.max(now, this.nextHoofAt))
      this.nextHoofAt += 1 / cadence
    }
  }

  private ensureHoofBuffer() {
    if (this.hoofState !== 'idle') return
    const context = this.context
    if (!context) return
    const fetchImpl =
      this.fetchImpl ??
      (typeof fetch === 'function'
        ? (url: string, init?: { signal?: AbortSignal }) =>
            fetch(url, init) as unknown as Promise<FetchResponseLike>
        : undefined)
    if (!fetchImpl) {
      this.hoofState = 'failed'
      this.fail('hoof', Error('fetch unavailable'))
      return
    }
    this.hoofState = 'loading'
    const url = this.resolve(HOOF_FILE)
    let signal: AbortSignal | undefined
    try {
      const timeout = (AbortSignal as unknown as { timeout?: (ms: number) => AbortSignal }).timeout
      if (typeof timeout === 'function') signal = timeout.call(AbortSignal, 12000)
    } catch {
      signal = undefined
    }
    Promise.resolve()
      .then(() => fetchImpl(url, signal ? { signal } : undefined))
      .then((response) => {
        if (!response.ok) throw Error('Hoof bank ' + (response.status ?? 'error'))
        return response.arrayBuffer()
      })
      .then((data) => Promise.resolve(context.decodeAudioData(data)))
      .then((buffer) => {
        if (this.disposed || this.context !== context) return
        this.hoofBuffer = buffer
        this.hoofState = 'ready'
      })
      .catch((error) => {
        if (this.disposed) return
        this.hoofState = 'failed'
        this.fail('hoof', error)
      })
  }

  private playHoof(when: number) {
    const context = this.context
    const buffer = this.hoofBuffer
    const destination = this.hoofGainNode
    if (!context || !buffer || !destination) return
    let source: AudioBufferSourceNode | undefined
    try {
      const node = context.createBufferSource()
      source = node
      node.buffer = buffer
      const variant = this.hoofVariant++ % HOOF_OFFSETS.length
      node.playbackRate.value = HOOF_RATES[variant]
      node.connect(destination)
      node.onended = () => {
        if (!this.hoofActive.delete(node)) return
        try {
          node.disconnect()
        } catch {
          // Already released.
        }
      }
      this.hoofActive.add(node)
      node.start(when, HOOF_OFFSETS[variant], HOOF_DURATION)
    } catch {
      if (source) {
        this.hoofActive.delete(source)
        try {
          source.disconnect()
        } catch {
          // Ignore release failures.
        }
      }
    }
  }

  private stopHoofSources() {
    for (const source of [...this.hoofActive]) {
      this.hoofActive.delete(source)
      source.onended = null
      try {
        source.stop()
      } catch {
        // Ignore already-ended sources.
      }
      try {
        source.disconnect()
      } catch {
        // Ignore already-disconnected sources.
      }
    }
    this.nextHoofAt = 0
  }

  async dispose() {
    if (this.disposed) return
    this.disposed = true
    this.stopHoofSources()
    for (const entry of this.media.values()) {
      this.clearEndedListener(entry)
      entry.playing = false
      try {
        entry.el.pause()
      } catch {
        // Ignore pause failures.
      }
      try {
        entry.el.removeEventListener('error', entry.errorListener)
      } catch {
        // Ignore listener removal failures.
      }
      try {
        entry.source.disconnect()
      } catch {
        // Already disconnected.
      }
    }
    this.media.clear()
    const context = this.context
    for (const node of this.ownedNodes) {
      try {
        node.disconnect()
      } catch {
        // Already disconnected.
      }
    }
    this.ownedNodes = []
    this.mixBus = this.masterGain = undefined
    this.limiter = undefined
    this.musicBus = this.musicDay = this.musicNight = this.musicVolume = undefined
    this.duckGain = undefined
    this.ambientBus = this.ambientVolume = undefined
    this.ambientGains = {}
    this.hoofGainNode = undefined
    this.voiceInput = this.voiceVolume = undefined
    this.context = undefined
    this.suspended = true
    if (context) {
      try {
        await context.close()
      } catch {
        // Ignore close failures.
      }
    }
  }
}
