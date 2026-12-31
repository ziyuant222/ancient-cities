export type SoundLayer = 'music' | 'ambient' | 'voice'

export type SoundPreferences = {
  master: boolean
  music: boolean
  ambient: boolean
  voice: boolean
  musicVolume: number
  ambientVolume: number
  voiceVolume: number
}

export const STORAGE_KEY = 'chengque-sound-v1'

export const DEFAULT_PREFERENCES: Readonly<SoundPreferences> = Object.freeze({
  master: false,
  music: true,
  ambient: true,
  voice: true,
  // Defaults only: the v1 loader retains every explicitly saved layer/volume.
  musicVolume: 0.22,
  ambientVolume: 0.45,
  voiceVolume: 1,
})

export type SoundStorage = Pick<Storage, 'getItem' | 'setItem'>

const clamp01 = (value: number) => Math.min(1, Math.max(0, value))

export function sanitizePreferences(value: unknown): SoundPreferences {
  const input = value && typeof value === 'object' ? (value as Record<string, unknown>) : {}
  const bool = (key: keyof SoundPreferences, fallback: boolean) =>
    typeof input[key] === 'boolean' ? (input[key] as boolean) : fallback
  const volume = (key: keyof SoundPreferences, fallback: number) => {
    const raw = input[key]
    return typeof raw === 'number' && Number.isFinite(raw) ? clamp01(raw) : fallback
  }
  return {
    master: bool('master', DEFAULT_PREFERENCES.master),
    music: bool('music', DEFAULT_PREFERENCES.music),
    ambient: bool('ambient', DEFAULT_PREFERENCES.ambient),
    voice: bool('voice', DEFAULT_PREFERENCES.voice),
    musicVolume: volume('musicVolume', DEFAULT_PREFERENCES.musicVolume),
    ambientVolume: volume('ambientVolume', DEFAULT_PREFERENCES.ambientVolume),
    voiceVolume: volume('voiceVolume', DEFAULT_PREFERENCES.voiceVolume),
  }
}

export function loadPreferences(storage?: SoundStorage | null): SoundPreferences {
  try {
    if (!storage) return { ...DEFAULT_PREFERENCES }
    const raw = storage.getItem(STORAGE_KEY)
    if (!raw) return { ...DEFAULT_PREFERENCES }
    return sanitizePreferences(JSON.parse(raw))
  } catch {
    return { ...DEFAULT_PREFERENCES }
  }
}

export function savePreferences(storage: SoundStorage | null | undefined, prefs: SoundPreferences) {
  try {
    if (!storage) return false
    storage.setItem(STORAGE_KEY, JSON.stringify(sanitizePreferences(prefs)))
    return true
  } catch {
    return false
  }
}

export function defaultStorage(): SoundStorage | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null
  } catch {
    return null
  }
}
