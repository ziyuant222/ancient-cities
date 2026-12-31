// Offline, deterministic synthesis for 城阙志's modern original score and
// ambient beds. No external recordings, samples, models or paid services are
// used. Run `node scripts/audio-synth.mjs` to rebuild public/audio/*.mp3 and
// the local audition mix in .local/audio-preview/soundscape-preview.wav.
import { execFileSync } from 'node:child_process'
import { mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const SR = 44100
const TWO_PI = Math.PI * 2
const clamp = (x, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x))
const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}
const midi = (note) => 440 * 2 ** ((note - 69) / 12)

export function mulberry32(seed) {
  let a = seed >>> 0
  return function () {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// --- instruments -----------------------------------------------------------

/** Warm plucked string: inharmonic partials, fast pick noise, long soft tail. */
export function pluck(freq, seconds, rate = SR, seed = 1, options = {}) {
  const n = Math.max(1, Math.round(seconds * rate))
  const out = new Float32Array(n)
  const rng = mulberry32(seed)
  const brightness = options.brightness ?? 0.7
  const decay = options.decay ?? 1.1
  const partials = []
  const maxPartials = Math.min(11, Math.floor((rate * 0.42) / freq))
  for (let k = 1; k <= maxPartials; k++) {
    const inharmonic = 1 + 0.00042 * k * k
    const f = freq * k * inharmonic
    if (f > rate * 0.44) break
    partials.push({
      f,
      phase: rng() * TWO_PI,
      amp: Math.pow(k, -1.28 - (1 - brightness) * 0.42) * (0.82 + 0.36 * rng()),
      decay: (0.95 + 0.52 * k) * decay,
    })
  }
  const attack = Math.min(0.006, seconds * 0.1)
  const release = Math.min(0.08, seconds * 0.25)
  let lp = 0
  let peak = 0
  for (let i = 0; i < n; i++) {
    const t = i / rate
    let sample = 0
    for (const p of partials)
      sample += p.amp * Math.exp(-t * p.decay) * Math.sin(TWO_PI * p.f * t + p.phase)
    const white = rng() * 2 - 1
    lp += 0.22 * (white - lp)
    sample += lp * Math.exp(-t * 95) * 0.16 * brightness
    const envIn = Math.min(1, t / attack)
    const envOut = Math.min(1, Math.max(0, (seconds - t) / release))
    const value = sample * envIn * envOut
    out[i] = value
    if (Math.abs(value) > peak) peak = Math.abs(value)
  }
  const gain = peak > 0 ? 0.55 / peak : 0
  for (let i = 0; i < n; i++) out[i] *= gain
  return out
}

/** Soft xiao/dizi-like breath tone with delayed vibrato and air noise. */
export function flute(freq, seconds, rate = SR, seed = 1, options = {}) {
  const n = Math.max(1, Math.round(seconds * rate))
  const out = new Float32Array(n)
  const rng = mulberry32(seed)
  const attack = Math.min(options.attack ?? 0.14, seconds * 0.35)
  const release = Math.min(options.release ?? 0.3, seconds * 0.4)
  const vibratoRate = 4.5 + rng() * 0.9
  const vibratoDepth = 0.0032 + rng() * 0.0016
  const drift = (rng() - 0.5) * 0.0016
  let phase = rng() * 0.4
  let noiseLp = 0
  let noiseBp = 0
  let peak = 0
  for (let i = 0; i < n; i++) {
    const t = i / rate
    const vibratoOn = smoothstep(0.2, 0.75, t)
    const vibrato = 1 + Math.sin(TWO_PI * vibratoRate * t) * vibratoDepth * vibratoOn
    const bend = 1 + drift * (1 - Math.exp(-t * 2.4))
    phase += (TWO_PI * freq * vibrato * bend) / rate
    const tone =
      Math.sin(phase) +
      0.2 * Math.sin(2 * phase + 0.35) +
      0.055 * Math.sin(3 * phase + 1.05) +
      0.022 * Math.sin(4 * phase + 0.2)
    const white = rng() * 2 - 1
    noiseLp += 0.11 * (white - noiseLp)
    noiseBp += 0.3 * (noiseLp - noiseBp)
    const breath = (noiseLp - noiseBp * 0.55) * 0.15
    const envIn = Math.sin(Math.min(1, t / attack) * Math.PI * 0.5)
    const envOut = Math.sin(Math.min(1, Math.max(0, (seconds - t) / release)) * Math.PI * 0.5)
    const value = (tone * 0.4 + breath) * envIn * envOut
    out[i] = value
    if (Math.abs(value) > peak) peak = Math.abs(value)
  }
  const gain = peak > 0 ? 0.45 / peak : 0
  for (let i = 0; i < n; i++) out[i] *= gain
  return out
}

function padTone(freq, seconds, rate, seed) {
  const n = Math.round(seconds * rate)
  const out = new Float32Array(n)
  const rng = mulberry32(seed)
  const attack = Math.min(1.1, seconds * 0.3)
  const release = Math.min(1.4, seconds * 0.32)
  const detune = 1 + (rng() - 0.5) * 0.003
  const phase = rng() * TWO_PI
  let peak = 0
  for (let i = 0; i < n; i++) {
    const t = i / rate
    const env = Math.min(1, t / attack) * Math.min(1, Math.max(0, (seconds - t) / release))
    const p = TWO_PI * freq * t
    const value =
      (Math.sin(p) +
        0.16 * Math.sin(2 * p * detune + phase) +
        0.05 * Math.sin(3 * p + phase * 0.5)) *
      env *
      0.22
    out[i] = value
    if (Math.abs(value) > peak) peak = Math.abs(value)
  }
  const gain = peak > 0 ? 0.4 / peak : 0
  for (let i = 0; i < n; i++) out[i] *= gain
  return out
}

function softBell(freq, seconds, rate, seed) {
  const n = Math.round(seconds * rate)
  const out = new Float32Array(n)
  const rng = mulberry32(seed)
  const partials = [
    [1, 0.5, 1.1],
    [2.01, 0.16, 1.8],
    [2.98, 0.07, 2.5],
    [4.15, 0.035, 3.3],
  ].map(([mul, amp, dec]) => ({ f: freq * mul, amp, dec, phase: rng() * TWO_PI }))
  let peak = 0
  for (let i = 0; i < n; i++) {
    const t = i / rate
    let s = 0
    for (const p of partials)
      s += p.amp * Math.exp(-t * p.dec) * Math.sin(TWO_PI * p.f * t + p.phase)
    const env = Math.min(1, t / 0.008) * Math.min(1, Math.max(0, (seconds - t) / 0.25))
    const value = s * env
    out[i] = value
    if (Math.abs(value) > peak) peak = Math.abs(value)
  }
  const gain = peak > 0 ? 0.3 / peak : 0
  for (let i = 0; i < n; i++) out[i] *= gain
  return out
}

// --- stereo, circular mixing and reverb ------------------------------------

function makeStereo(seconds, rate = SR) {
  const n = Math.round(seconds * rate)
  return { l: new Float32Array(n), r: new Float32Array(n), n, rate, seconds }
}

function addMonoCircular(buf, samples, startSec, gain, pan = 0) {
  const angle = ((clamp(pan, -1, 1) + 1) * Math.PI) / 4
  const gl = Math.cos(angle) * gain
  const gr = Math.sin(angle) * gain
  const start = Math.round(startSec * buf.rate)
  const n = buf.n
  for (let i = 0; i < samples.length; i++) {
    const idx = (((start + i) % n) + n) % n
    buf.l[idx] += samples[i] * gl
    buf.r[idx] += samples[i] * gr
  }
}

function addMonoLinear(buf, samples, startSec, gain, pan = 0) {
  const angle = ((clamp(pan, -1, 1) + 1) * Math.PI) / 4
  const gl = Math.cos(angle) * gain
  const gr = Math.sin(angle) * gain
  const start = Math.round(startSec * buf.rate)
  for (let i = 0; i < samples.length; i++) {
    const idx = start + i
    if (idx < 0 || idx >= buf.n) continue
    buf.l[idx] += samples[i] * gl
    buf.r[idx] += samples[i] * gr
  }
}

function reverbCircular(buf, { wet = 0.24, t60 = 2.6, damp = 0.34, predelay = 0.015 } = {}) {
  const n = buf.n
  const rate = buf.rate
  const dryL = buf.l.slice()
  const dryR = buf.r.slice()
  const base = [0.0297, 0.0371, 0.0413, 0.0479]
  const makeLines = (offset) =>
    base.map((d, k) => {
      const len = Math.max(2, Math.round((d + offset * (k + 1) * 0.00027) * rate))
      return {
        buf: new Float32Array(len),
        len,
        idx: 0,
        lp: 0,
        fb: Math.exp((-6.907755 * (len / rate)) / t60),
      }
    })
  const left = makeLines(0)
  const right = makeLines(1.15)
  const pre = Math.max(1, Math.round(predelay * rate))
  const outL = new Float32Array(n)
  const outR = new Float32Array(n)
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < n; i++) {
      const src = (i - pre + n) % n
      const inL = dryL[src]
      const inR = dryR[src]
      const oL = left.map((line) => line.buf[line.idx])
      const oR = right.map((line) => line.buf[line.idx])
      const sumL = oL[0] + oL[1] + oL[2] + oL[3]
      const sumR = oR[0] + oR[1] + oR[2] + oR[3]
      for (let k = 0; k < 4; k++) {
        const line = left[k]
        const mix = oL[k] * 0.62 - sumL * 0.12 + oR[k] * 0.18
        line.lp += damp * (mix - line.lp)
        line.buf[line.idx] = inL * 0.42 + inR * 0.08 + line.fb * line.lp
        line.idx = (line.idx + 1) % line.len
      }
      for (let k = 0; k < 4; k++) {
        const line = right[k]
        const mix = oR[k] * 0.62 - sumR * 0.12 + oL[k] * 0.18
        line.lp += damp * (mix - line.lp)
        line.buf[line.idx] = inR * 0.42 + inL * 0.08 + line.fb * line.lp
        line.idx = (line.idx + 1) % line.len
      }
      if (pass === 1) {
        outL[i] = sumL * 0.3
        outR[i] = sumR * 0.3
      }
    }
  }
  for (let i = 0; i < n; i++) {
    buf.l[i] = dryL[i] + outL[i] * wet
    buf.r[i] = dryR[i] + outR[i] * wet
  }
}

function stats(buf) {
  let sum = 0
  let peak = 0
  for (let i = 0; i < buf.n; i++) {
    const l = buf.l[i]
    const r = buf.r[i]
    sum += l * l + r * r
    peak = Math.max(peak, Math.abs(l), Math.abs(r))
  }
  const rms = Math.sqrt(sum / (2 * buf.n))
  const seam = Math.max(
    Math.abs(buf.l[0] - buf.l[buf.n - 1]),
    Math.abs(buf.r[0] - buf.r[buf.n - 1]),
  )
  return { rms, peak, seam }
}

function normalize(buf, targetRms, ceiling = 0.8) {
  const s = stats(buf)
  let gain = s.rms > 0 ? targetRms / s.rms : 0
  if (s.peak * gain > ceiling) gain = ceiling / s.peak
  for (let i = 0; i < buf.n; i++) {
    buf.l[i] *= gain
    buf.r[i] *= gain
  }
  return stats(buf)
}

function softLimit(value) {
  if (Math.abs(value) <= 0.7) return value
  return Math.sign(value) * (0.7 + 0.3 * Math.tanh((Math.abs(value) - 0.7) / 0.3))
}

// --- original score --------------------------------------------------------

const CHORDS = {
  G: { root: 43, fifth: 50, arp: [55, 59, 62, 67, 71, 74], air: 67 },
  D: { root: 50, fifth: 57, arp: [62, 64, 69, 74, 76, 69], air: 69 },
  E: { root: 52, fifth: 59, arp: [64, 67, 71, 76, 74, 59], air: 64 },
  A: { root: 45, fifth: 52, arp: [57, 59, 62, 64, 69, 71], air: 69 },
}
const NIGHT_CHORDS = {
  E: { root: 40, fifth: 47, arp: [59, 62, 64, 67, 71, 74], air: 64 },
  G: { root: 43, fifth: 50, arp: [55, 59, 62, 64, 67, 71], air: 67 },
  D: { root: 38, fifth: 45, arp: [57, 62, 64, 67, 69, 74], air: 62 },
  A: { root: 45, fifth: 52, arp: [57, 59, 62, 64, 69, 71], air: 69 },
}

const DAY_PROGRESSION = [
  'G',
  'G',
  'D',
  'D',
  'E',
  'E',
  'D',
  'D',
  'G',
  'G',
  'E',
  'E',
  'D',
  'D',
  'G',
  'D',
  'E',
  'E',
  'G',
  'G',
  'D',
  'D',
  'A',
  'A',
  'G',
  'G',
  'D',
  'D',
  'E',
  'E',
  'G',
  'G',
]
const NIGHT_PROGRESSION = [
  'E',
  'E',
  'G',
  'G',
  'D',
  'D',
  'E',
  'E',
  'E',
  'G',
  'A',
  'A',
  'D',
  'D',
  'E',
  'E',
  'G',
  'D',
  'E',
  'E',
  'G',
  'D',
  'A',
  'E',
  'E',
  'E',
  'G',
  'G',
  'D',
  'D',
  'E',
  'E',
]

// Phrase templates: [midi note, beat offset, duration in beats].
const DAY_FLUTE = [
  [
    [62, 0, 2],
    [64, 2, 1],
    [67, 3, 2.5],
    [69, 5.5, 0.5],
    [67, 6, 2],
    [64, 8, 1.5],
    [62, 9.5, 1.5],
    [64, 11, 1],
    [62, 12, 3.4],
  ],
  [
    [67, 0, 2],
    [69, 2, 1],
    [71, 3, 2],
    [69, 5, 1],
    [67, 6, 2],
    [64, 8, 2],
    [67, 10, 1],
    [69, 11, 2],
    [67, 13, 2.7],
  ],
  [
    [64, 0, 1.5],
    [67, 1.5, 1.5],
    [69, 3, 1],
    [67, 4, 2],
    [62, 6, 2],
    [64, 8, 2],
    [67, 10, 1.5],
    [64, 11.5, 3.8],
  ],
  [
    [69, 0, 2],
    [71, 2, 1],
    [69, 3, 1.5],
    [67, 4.5, 1.5],
    [64, 6, 2],
    [62, 8, 2],
    [64, 10, 1],
    [67, 11, 1],
    [62, 12, 3.5],
  ],
]
const NIGHT_FLUTE = [
  [
    [59, 0, 3],
    [62, 3, 2],
    [64, 5, 2],
    [62, 7, 1],
    [59, 8, 3],
    [57, 11, 2],
    [52, 13, 3.2],
  ],
  [
    [57, 0, 2],
    [59, 2, 2],
    [62, 4, 2],
    [59, 6, 3],
    [57, 9, 2],
    [59, 11, 2],
    [52, 13, 3.2],
  ],
  [
    [62, 0, 3],
    [64, 3, 1.5],
    [62, 4.5, 2],
    [59, 6.5, 3],
    [57, 9.5, 2],
    [59, 11.5, 4.2],
  ],
  [
    [64, 0, 2],
    [62, 2, 2],
    [59, 4, 2],
    [57, 6, 4],
    [55, 10, 2],
    [57, 12, 4],
  ],
]

function renderBgm(kind) {
  const day = kind === 'day'
  const bpm = day ? 72 : 66
  const beat = 60 / bpm
  const bars = 32
  const seconds = bars * 4 * beat
  const buf = makeStereo(seconds, SR)
  const rng = mulberry32(day ? 71001 : 71002)
  const progression = day ? DAY_PROGRESSION : NIGHT_PROGRESSION
  const chords = day ? CHORDS : NIGHT_CHORDS
  const flutePhrases = day ? DAY_FLUTE : NIGHT_FLUTE
  const arpPatterns = day
    ? [
        [
          [0, 0, 0.27],
          [1.5, 1, 0.17],
          [2.5, 2, 0.19],
        ],
        [
          [0, 0, 0.26],
          [1, 1, 0.15],
          [2, 2, 0.18],
          [3, 3, 0.14],
        ],
        [
          [0, 0, 0.26],
          [2, 1, 0.17],
          [3, 2, 0.16],
        ],
        [
          [0, 0, 0.25],
          [0.75, 2, 0.12],
          [2, 1, 0.17],
          [3.25, 3, 0.13],
        ],
      ]
    : [
        [
          [0, 0, 0.24],
          [2.5, 2, 0.14],
        ],
        [
          [0, 0, 0.23],
          [1.5, 1, 0.12],
          [3, 2, 0.13],
        ],
        [
          [0, 0, 0.22],
          [2, 1, 0.13],
          [3.5, 3, 0.11],
        ],
        [
          [0, 0, 0.23],
          [1, 2, 0.11],
          [2.5, 1, 0.12],
        ],
      ]
  const fluteBars = new Set([4, 12, 20, 28])
  const melodyBars = new Set(day ? [16, 17, 18, 19, 24, 25, 26, 27] : [16, 20, 24, 28])

  // Low open drone every two bars.
  for (let bar = 0; bar < bars; bar += 2) {
    const chord = chords[progression[bar]]
    const dur = 8 * beat + 0.5
    const start = bar * 4 * beat
    const root = padTone(midi(chord.root), dur, SR, Math.floor(rng() * 1e9))
    const fifth = padTone(midi(chord.fifth), dur, SR, Math.floor(rng() * 1e9))
    const g = 0.052
    addMonoCircular(buf, root, start, g, -0.35)
    addMonoCircular(buf, root, start + 0.018, g * 0.6, 0.35)
    addMonoCircular(buf, fifth, start, g * 0.62, 0.25)
    addMonoCircular(buf, fifth, start + 0.026, g * 0.4, -0.25)
    if (!day) {
      const upper = padTone(midi(chord.root + 12), dur, SR, Math.floor(rng() * 1e9))
      addMonoCircular(buf, upper, start, 0.03, 0.16)
      addMonoCircular(buf, upper, start + 0.021, 0.018, -0.16)
    }
  }

  // Plucked string bed: sparse arpeggios, varied by bar and section.
  for (let bar = 0; bar < bars; bar++) {
    const chord = chords[progression[bar]]
    const barStart = bar * 4 * beat
    const sectionThin = bar >= 28 || bar < 2
    const pattern = arpPatterns[Math.floor(rng() * arpPatterns.length)]
    for (let k = 0; k < pattern.length; k++) {
      const [offset, degree, velocity] = pattern[k]
      if (sectionThin && k === pattern.length - 1 && rng() < 0.6) continue
      if (!sectionThin && k > 0 && rng() < 0.12) continue
      const note = chord.arp[degree % chord.arp.length]
      const freq = midi(note)
      const high = note >= 67
      const samples = pluck(freq, high ? 1.8 : 2.8, SR, Math.floor(rng() * 1e9), {
        brightness: day ? (high ? 0.76 : 0.64) : 0.58,
        decay: day ? (high ? 1.55 : 1.12) : 0.95,
      })
      const pan = k % 2 ? 0.34 : -0.3
      addMonoCircular(buf, samples, barStart + offset * beat, velocity * (day ? 1 : 0.86), pan)
    }
  }

  // Sparse upper plucked answer in selected bars.
  for (let bar = 0; bar < bars; bar++) {
    if (!melodyBars.has(bar)) continue
    const chord = chords[progression[bar]]
    const barStart = bar * 4 * beat
    const notes = day
      ? [
          [0, 3, 0.16],
          [1.5, 4, 0.12],
          [2.5, 5, 0.13],
        ]
      : [
          [0.5, 2, 0.12],
          [2.5, 4, 0.1],
        ]
    for (const [offset, degree, velocity] of notes) {
      if (rng() < 0.2) continue
      const note = chord.arp[degree % chord.arp.length] + (day ? 12 : 0)
      const samples = pluck(midi(note), day ? 1.6 : 2.2, SR, Math.floor(rng() * 1e9), {
        brightness: 0.74,
        decay: 1.7,
      })
      addMonoCircular(buf, samples, barStart + offset * beat, velocity, 0.12)
    }
  }

  // Flute / xiao phrases enter every eight bars and leave space between.
  for (let phrase = 0; phrase < 4; phrase++) {
    const bar = [...fluteBars][phrase]
    const startBeat = bar * 4
    const phraseNotes = flutePhrases[phrase]
    for (let i = 0; i < phraseNotes.length; i++) {
      const [note, offset, duration] = phraseNotes[i]
      const durSec = Math.max(0.35, duration * beat * 0.97)
      const samples = flute(midi(note), durSec, SR, Math.floor(rng() * 1e9), {
        attack: day ? 0.14 : 0.2,
        release: day ? 0.26 : 0.36,
      })
      const gain = day ? 0.2 : 0.18
      const pan = i % 2 ? 0.16 : -0.16
      addMonoCircular(buf, samples, (startBeat + offset) * beat, gain, pan)
    }
  }

  // Soft low bell marks the two larger section turns without becoming a cue beep.
  for (const bar of [0, 16]) {
    const chord = chords[progression[bar]]
    const bell = softBell(midi(chord.air), 4.2, SR, Math.floor(rng() * 1e9))
    addMonoCircular(buf, bell, bar * 4 * beat, day ? 0.055 : 0.07, 0.05)
  }

  reverbCircular(buf, {
    wet: day ? 0.26 : 0.32,
    t60: day ? 2.7 : 3.3,
    damp: day ? 0.36 : 0.28,
  })
  for (let i = 0; i < buf.n; i++) {
    buf.l[i] = softLimit(buf.l[i])
    buf.r[i] = softLimit(buf.r[i])
  }
  return { buf, stats: normalize(buf, day ? 0.092 : 0.078, 0.72) }
}

// --- procedural ambient beds ----------------------------------------------

function noiseArray(n, seed) {
  const rng = mulberry32(seed)
  const raw = new Float32Array(n)
  for (let i = 0; i < n; i++) raw[i] = rng() * 2 - 1
  return raw
}

/** Chamberlin state-variable filter run twice so a looped noise bed is seamless. */
function filterCircular(raw, rate, { type = 'band', cutoff, q = 0.85 }) {
  const n = raw.length
  const out = new Float32Array(n)
  let low = 0
  let band = 0
  let high = 0
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < n; i++) {
      const t = i / rate
      const c = clamp(typeof cutoff === 'function' ? cutoff(t) : cutoff, 20, rate * 0.2)
      const f = Math.min(0.92, 2 * Math.sin((Math.PI * c) / rate))
      low += f * band
      high = raw[i] - low - q * band
      band += f * high
      if (pass === 1) out[i] = type === 'low' ? low : type === 'high' ? high : band
    }
  }
  return out
}

function periodicGust(t, seconds, seed, min = 0, max = 1) {
  const rng = mulberry32(seed)
  const p1 = rng() * TWO_PI
  const p2 = rng() * TWO_PI
  const p3 = rng() * TWO_PI
  const k1 = 1 + Math.floor(rng() * 2)
  const k2 = 3 + Math.floor(rng() * 3)
  const k3 = 7 + Math.floor(rng() * 5)
  const w = (TWO_PI * t) / seconds
  const value =
    0.52 +
    0.26 * Math.sin(w * k1 + p1) +
    0.14 * Math.sin(w * k2 + p2) +
    0.08 * Math.sin(w * k3 + p3)
  return min + (max - min) * clamp(value)
}

function addNoiseBed(buf, seed, opts) {
  const { gain, pan = 0, type = 'band', cutoff, q = 0.85, amp, seconds = buf.seconds } = opts
  const raw = noiseArray(buf.n, seed)
  const filtered = filterCircular(raw, buf.rate, { type, cutoff, q })
  const angle = ((clamp(pan, -1, 1) + 1) * Math.PI) / 4
  const gl = Math.cos(angle) * gain
  const gr = Math.sin(angle) * gain
  for (let i = 0; i < buf.n; i++) {
    const a = amp ? amp(i / buf.rate) : 1
    buf.l[i] += filtered[i] * gl * a
    buf.r[i] += filtered[i] * gr * a
  }
}

function addChirp(buf, start, duration, freqFn, gain, pan, shape = 'sine') {
  const n = Math.round(duration * buf.rate)
  const out = new Float32Array(n)
  let phase = 0
  for (let i = 0; i < n; i++) {
    const t = i / buf.rate
    const u = t / duration
    const f = freqFn(u)
    phase += (TWO_PI * f) / buf.rate
    const env =
      Math.sin(Math.min(1, u * 8) * Math.PI * 0.5) *
      Math.sin(Math.min(1, (1 - u) * 6) * Math.PI * 0.5)
    let s = Math.sin(phase)
    if (shape === 'warble') s = Math.sin(phase + Math.sin(TWO_PI * 24 * t) * 0.8)
    if (shape === 'trill') s *= 0.55 + 0.45 * Math.sin(TWO_PI * 34 * t)
    out[i] = s * env
  }
  addMonoLinear(buf, out, start, gain, pan)
}

function addClink(buf, start, gain, pan, seed) {
  const rng = mulberry32(seed)
  const n = Math.round(0.32 * buf.rate)
  const out = new Float32Array(n)
  const partials = [0, 1, 2].map((k) => ({
    f: 1250 + rng() * 2600 + k * 380,
    amp: 0.5 / (k + 1) ** 1.2,
    dec: 12 + rng() * 18 + k * 8,
    phase: rng() * TWO_PI,
  }))
  for (let i = 0; i < n; i++) {
    const t = i / buf.rate
    let s = 0
    for (const p of partials)
      s += p.amp * Math.exp(-t * p.dec) * Math.sin(TWO_PI * p.f * t + p.phase)
    out[i] = s * Math.min(1, t / 0.002)
  }
  addMonoLinear(buf, out, start, gain, pan)
}

function addWoodTap(buf, start, gain, pan, seed) {
  const rng = mulberry32(seed)
  const n = Math.round(0.22 * buf.rate)
  const out = new Float32Array(n)
  let lp = 0
  for (let i = 0; i < n; i++) {
    const t = i / buf.rate
    const white = rng() * 2 - 1
    lp += 0.18 * (white - lp)
    const thump = Math.sin(TWO_PI * (155 - 35 * t) * t) * Math.exp(-t * 28)
    const knock = Math.sin(TWO_PI * 620 * t) * Math.exp(-t * 55)
    out[i] = (thump * 0.65 + knock * 0.25 + lp * Math.exp(-t * 60) * 0.35) * Math.min(1, t / 0.002)
  }
  addMonoLinear(buf, out, start, gain, pan)
}

/** Fold the rendered tail over the head so the loop boundary is continuous. */
function foldLoop(buf, seconds) {
  const n = Math.round(seconds * buf.rate)
  const fade = Math.max(1, buf.n - n)
  const out = makeStereo(seconds, buf.rate)
  for (let i = 0; i < n; i++) {
    if (i < fade) {
      const w = i / fade
      out.l[i] = buf.l[i] * w + buf.l[n + i] * (1 - w)
      out.r[i] = buf.r[i] * w + buf.r[n + i] * (1 - w)
    } else {
      out.l[i] = buf.l[i]
      out.r[i] = buf.r[i]
    }
  }
  return out
}

function finishAmbient(buf, seconds, targetRms, ceiling, reverb) {
  reverbCircular(buf, reverb)
  const loop = foldLoop(buf, seconds)
  return { buf: loop, stats: normalize(loop, targetRms, ceiling) }
}

function addBirdCall(buf, start, kind, gain, pan, seed) {
  const rng = mulberry32(seed)
  if (kind === 'whistle') {
    const base = 2300 + rng() * 900
    addChirp(
      buf,
      start,
      0.14 + rng() * 0.08,
      (u) => base * (1 + 0.32 * Math.sin(u * Math.PI) - 0.1 * u),
      gain,
      pan,
    )
    if (rng() < 0.6)
      addChirp(
        buf,
        start + 0.2,
        0.12,
        (u) => base * (1.08 + 0.2 * Math.sin(u * Math.PI) - 0.16 * u),
        gain * 0.75,
        pan + 0.08,
      )
  } else if (kind === 'trill') {
    const base = 2800 + rng() * 700
    const count = 4 + Math.floor(rng() * 3)
    for (let k = 0; k < count; k++)
      addChirp(
        buf,
        start + k * 0.06,
        0.045,
        (u) => base * (1 + 0.08 * Math.sin(u * Math.PI)),
        gain * 0.8,
        pan,
        'trill',
      )
  } else {
    const base = 1900 + rng() * 600
    addChirp(
      buf,
      start,
      0.26 + rng() * 0.12,
      (u) => base * (1 + 0.18 * Math.sin(u * Math.PI * 2)),
      gain,
      pan,
      'warble',
    )
  }
}

function renderMarket() {
  const seconds = 28
  const buf = makeStereo(seconds + 2)
  const rng = mulberry32(3101)
  // Low crowd room tone.
  addNoiseBed(buf, 3111, { gain: 0.1, pan: 0, type: 'low', cutoff: 170, q: 0.8 })
  addNoiseBed(buf, 3112, { gain: 0.08, pan: 0.1, type: 'low', cutoff: 210, q: 0.8 })
  // Murmur: formant-like bands with syllable-rate amplitude movement, not speech.
  for (let v = 0; v < 9; v++) {
    const center = 260 + rng() * 620
    const q = 1.7 + rng() * 1.4
    const rate = 2.1 + rng() * 2.8
    const phase = rng() * TWO_PI
    const phrase = 1 + Math.floor(rng() * 4)
    const pan = rng() * 1.4 - 0.7
    addNoiseBed(buf, 3200 + v, {
      gain: 0.075 + rng() * 0.04,
      pan,
      type: 'band',
      cutoff: (t) => center * (1 + 0.07 * Math.sin(TWO_PI * 0.21 * t + phase)),
      q,
      amp: (t) => {
        const syll = 0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(TWO_PI * rate * t + phase), 1.6)
        const speech =
          0.45 + 0.55 * (0.5 + 0.5 * Math.sin((TWO_PI * phrase * t) / seconds + phase * 0.7))
        return syll * speech
      },
    })
  }
  // Small wares: irregular ceramic/metal clinks and wood taps.
  for (let i = 0; i < 18; i++) {
    const t = ((i + 0.15 + rng() * 0.7) / 18) * seconds
    const pan = rng() * 1.5 - 0.75
    if (rng() < 0.55) addClink(buf, t, 0.045 + rng() * 0.04, pan, Math.floor(rng() * 1e9))
    else addWoodTap(buf, t, 0.05 + rng() * 0.035, pan, Math.floor(rng() * 1e9))
  }
  return finishAmbient(buf, seconds, 0.06, 0.62, { wet: 0.12, t60: 1.3, damp: 0.42 })
}

function renderStreet() {
  const seconds = 36
  const buf = makeStereo(seconds + 2)
  const rng = mulberry32(3201)
  // Wind through open streets: slow gusts across two broad noise bands.
  addNoiseBed(buf, 3211, {
    gain: 0.2,
    pan: -0.35,
    type: 'band',
    cutoff: (t) => 190 + 130 * periodicGust(t, seconds, 3212),
    q: 0.72,
    amp: (t) => 0.35 + 0.65 * periodicGust(t, seconds, 3213),
  })
  addNoiseBed(buf, 3214, {
    gain: 0.17,
    pan: 0.38,
    type: 'band',
    cutoff: (t) => 260 + 210 * periodicGust(t, seconds, 3215),
    q: 0.78,
    amp: (t) => 0.3 + 0.7 * periodicGust(t, seconds, 3216),
  })
  addNoiseBed(buf, 3217, {
    gain: 0.09,
    pan: 0,
    type: 'band',
    cutoff: (t) => 720 + 360 * periodicGust(t, seconds, 3218),
    q: 1.1,
    amp: (t) => 0.2 + 0.8 * periodicGust(t, seconds, 3219),
  })
  // Distant travel: soft cart/hoof thumps, wheel creak and rare bell.
  for (let i = 0; i < 11; i++) {
    const t = ((i + 0.2 + rng() * 0.6) / 11) * seconds
    const pan = rng() * 1.3 - 0.65
    const r = rng()
    if (r < 0.5) {
      addWoodTap(buf, t, 0.045 + rng() * 0.03, pan, Math.floor(rng() * 1e9))
    } else if (r < 0.8) {
      const base = 170 + rng() * 90
      addChirp(
        buf,
        t,
        0.7 + rng() * 0.5,
        (u) => base * (0.9 + 0.12 * Math.sin(u * Math.PI * 4)),
        0.035,
        pan,
      )
    } else {
      const bell = softBell(520 + rng() * 180, 1.8, buf.rate, Math.floor(rng() * 1e9))
      addMonoLinear(buf, bell, t, 0.04, pan)
    }
  }
  return finishAmbient(buf, seconds, 0.065, 0.66, { wet: 0.17, t60: 2.1, damp: 0.38 })
}

function renderWoods() {
  const seconds = 32
  const buf = makeStereo(seconds + 2)
  const rng = mulberry32(3301)
  addNoiseBed(buf, 3311, {
    gain: 0.055,
    pan: -0.4,
    type: 'band',
    cutoff: (t) => 2200 + 900 * periodicGust(t, seconds, 3312),
    q: 0.8,
    amp: (t) => 0.25 + 0.75 * periodicGust(t, seconds, 3313),
  })
  addNoiseBed(buf, 3314, {
    gain: 0.052,
    pan: 0.42,
    type: 'band',
    cutoff: (t) => 2800 + 1100 * periodicGust(t, seconds, 3315),
    q: 0.85,
    amp: (t) => 0.2 + 0.8 * periodicGust(t, seconds, 3316),
  })
  addNoiseBed(buf, 3317, { gain: 0.1, pan: 0, type: 'low', cutoff: 420, q: 0.8 })
  addNoiseBed(buf, 3318, {
    gain: 0.06,
    pan: 0.1,
    type: 'band',
    cutoff: (t) => 720 + 240 * periodicGust(t, seconds, 3319),
    q: 0.9,
    amp: (t) => 0.25 + 0.75 * periodicGust(t, seconds, 3320),
  })
  const kinds = ['whistle', 'trill', 'warble']
  const calls = [1.2, 5.6, 8.1, 12.9, 16.4, 19.2, 23.8, 27.5]
  for (let i = 0; i < calls.length; i++) {
    const t = calls[i] + (rng() - 0.5) * 0.8
    addBirdCall(
      buf,
      t,
      kinds[i % kinds.length],
      0.075 + rng() * 0.045,
      rng() * 1.4 - 0.7,
      Math.floor(rng() * 1e9),
    )
    if (rng() < 0.35)
      addBirdCall(
        buf,
        t + 0.65 + rng() * 0.5,
        kinds[(i + 1) % kinds.length],
        0.05,
        rng() * 1.2 - 0.6,
        Math.floor(rng() * 1e9),
      )
  }
  return finishAmbient(buf, seconds, 0.052, 0.62, { wet: 0.22, t60: 2.4, damp: 0.32 })
}

function renderWater() {
  const seconds = 24
  const buf = makeStereo(seconds + 2)
  const rng = mulberry32(3401)
  const wave =
    (seed, cycles, phaseShift = 0) =>
    (t) => {
      const r = mulberry32(seed)
      const p = r() * TWO_PI + phaseShift
      return 0.28 + 0.72 * Math.pow(0.5 + 0.5 * Math.sin((TWO_PI * cycles * t) / seconds + p), 1.4)
    }
  addNoiseBed(buf, 3411, {
    gain: 0.22,
    pan: -0.3,
    type: 'band',
    cutoff: (t) => 340 + 170 * periodicGust(t, seconds, 3412),
    q: 0.7,
    amp: wave(3413, 4),
  })
  addNoiseBed(buf, 3414, {
    gain: 0.18,
    pan: 0.32,
    type: 'band',
    cutoff: (t) => 760 + 380 * periodicGust(t, seconds, 3415),
    q: 0.75,
    amp: wave(3416, 5, 0.9),
  })
  addNoiseBed(buf, 3417, {
    gain: 0.12,
    pan: 0,
    type: 'band',
    cutoff: (t) => 1450 + 520 * periodicGust(t, seconds, 3418),
    q: 0.9,
    amp: wave(3419, 7, 1.8),
  })
  addNoiseBed(buf, 3420, { gain: 0.09, pan: 0.1, type: 'low', cutoff: 140, q: 0.8 })
  // Bubbles and little splashes.
  for (let i = 0; i < 44; i++) {
    const t = rng() * seconds
    const f0 = 520 + rng() * 780
    const dur = 0.025 + rng() * 0.045
    addChirp(buf, t, dur, (u) => f0 * (1 + 0.55 * u), 0.028 + rng() * 0.025, rng() * 1.6 - 0.8)
  }
  return finishAmbient(buf, seconds, 0.064, 0.66, { wet: 0.18, t60: 2.0, damp: 0.36 })
}

function renderNight() {
  const seconds = 28
  const buf = makeStereo(seconds + 2)
  const rng = mulberry32(3501)
  addNoiseBed(buf, 3511, {
    gain: 0.13,
    pan: -0.3,
    type: 'band',
    cutoff: (t) => 150 + 80 * periodicGust(t, seconds, 3512),
    q: 0.75,
    amp: (t) => 0.3 + 0.7 * periodicGust(t, seconds, 3513),
  })
  addNoiseBed(buf, 3514, {
    gain: 0.1,
    pan: 0.35,
    type: 'band',
    cutoff: (t) => 240 + 120 * periodicGust(t, seconds, 3515),
    q: 0.8,
    amp: (t) => 0.25 + 0.75 * periodicGust(t, seconds, 3516),
  })
  // Crickets: several distant pulse trains with slow phrase gates.
  for (let c = 0; c < 6; c++) {
    const carrier = 3200 + rng() * 900
    const pulse = 26 + rng() * 14
    const phraseCycles = 5 + Math.floor(rng() * 5)
    const phase = rng() * TWO_PI
    const pan = rng() * 1.5 - 0.75
    const gain = 0.022 + rng() * 0.018
    const n = buf.n
    const tone = new Float32Array(n)
    for (let i = 0; i < n; i++) {
      const t = i / buf.rate
      const gate = smoothstep(0.15, 0.55, Math.sin((TWO_PI * phraseCycles * t) / seconds + phase))
      const pulses = Math.pow(0.5 + 0.5 * Math.sin(TWO_PI * pulse * t + phase * 0.5), 3)
      const wobble = 1 + 0.006 * Math.sin(TWO_PI * 0.7 * t + phase)
      tone[i] = Math.sin(TWO_PI * carrier * wobble * t) * pulses * gate * 0.55
    }
    addMonoLinear(buf, tone, 0, gain, pan)
  }
  // Occasional soft night water/branch colour.
  for (let i = 0; i < 5; i++) {
    const t = (i + 0.2 + rng() * 0.6) * (seconds / 5)
    addChirp(buf, t, 0.18, (u) => 480 + 140 * Math.sin(u * Math.PI), 0.025, rng() * 1.4 - 0.7)
  }
  return finishAmbient(buf, seconds, 0.048, 0.58, { wet: 0.2, t60: 2.6, damp: 0.3 })
}

// --- hooves ---------------------------------------------------------------

function renderHoofBank() {
  const rate = 22050
  const seconds = 1.38
  const n = Math.round(seconds * rate)
  const out = new Float32Array(n)
  const offsets = [0, 0.32, 0.64, 0.96]
  const hitLength = 0.26
  for (let hit = 0; hit < 4; hit++) {
    const rng = mulberry32(9100 + hit)
    const h = new Float32Array(Math.round(hitLength * rate))
    let lp = 0
    let bp = 0
    for (let i = 0; i < h.length; i++) {
      const t = i / rate
      const white = rng() * 2 - 1
      lp += 0.08 * (white - lp)
      bp += 0.3 * (white - bp)
      const thump = Math.sin(TWO_PI * (98 - 32 * t + hit * 4) * t) * Math.exp(-t * 26) * 0.55
      const clop = Math.sin(TWO_PI * (410 + hit * 35) * t) * Math.exp(-t * 46) * 0.42
      const clop2 = Math.sin(TWO_PI * (690 + hit * 40) * t) * Math.exp(-t * 62) * 0.22
      const crunch = (bp - lp * 0.5) * Math.exp(-t * 48) * 0.75
      const env = Math.min(1, t / 0.003) * Math.min(1, Math.max(0, (hitLength - t) / 0.035))
      h[i] = (thump + clop + clop2 + crunch) * env
    }
    let peak = 0
    for (const v of h) peak = Math.max(peak, Math.abs(v))
    const start = Math.round(offsets[hit] * rate)
    const gain = 0.66 / (peak || 1)
    for (let i = 0; i < h.length && start + i < n; i++) out[start + i] += h[i] * gain
  }
  return { samples: out, rate, seconds }
}

// --- encoding, preview and main -------------------------------------------

export function encodeWav(interleaved, channels, rate = SR) {
  const frames = Math.floor(interleaved.length / channels)
  const bytes = Buffer.alloc(44 + frames * channels * 2)
  bytes.write('RIFF', 0)
  bytes.writeUInt32LE(36 + frames * channels * 2, 4)
  bytes.write('WAVE', 8)
  bytes.write('fmt ', 12)
  bytes.writeUInt32LE(16, 16)
  bytes.writeUInt16LE(1, 20)
  bytes.writeUInt16LE(channels, 22)
  bytes.writeUInt32LE(rate, 24)
  bytes.writeUInt32LE(rate * channels * 2, 28)
  bytes.writeUInt16LE(channels * 2, 32)
  bytes.writeUInt16LE(16, 34)
  bytes.write('data', 36)
  bytes.writeUInt32LE(frames * channels * 2, 40)
  for (let i = 0; i < frames * channels; i++) {
    const v = Math.max(-1, Math.min(1, interleaved[i]))
    bytes.writeInt16LE(Math.round(v * 32767), 44 + i * 2)
  }
  return bytes
}

function writeWav(path, channels, rate = SR) {
  const frames = channels[0].length
  const interleaved = new Float32Array(frames * channels.length)
  for (let i = 0; i < frames; i++)
    for (let c = 0; c < channels.length; c++) interleaved[i * channels.length + c] = channels[c][i]
  writeFileSync(path, encodeWav(interleaved, channels.length, rate))
}

function encodeMp3(path, channels, rate, bitrate, title, comment) {
  const frames = channels[0].length
  const interleaved = new Float32Array(frames * channels.length)
  for (let i = 0; i < frames; i++)
    for (let c = 0; c < channels.length; c++) interleaved[i * channels.length + c] = channels[c][i]
  execFileSync(
    'ffmpeg',
    [
      '-nostdin',
      '-y',
      '-v',
      'error',
      '-f',
      'f32le',
      '-ar',
      String(rate),
      '-ac',
      String(channels.length),
      '-i',
      'pipe:0',
      '-c:a',
      'libmp3lame',
      '-b:a',
      bitrate + 'k',
      '-ar',
      String(rate),
      '-ac',
      String(channels.length),
      '-map_metadata',
      '-1',
      '-metadata',
      'title=' + title,
      '-metadata',
      'artist=城阙志 contributors',
      '-metadata',
      'comment=' + comment,
      path,
    ],
    { input: Buffer.from(interleaved.buffer, interleaved.byteOffset, interleaved.byteLength) },
  )
}

function mixPreview(tracks, hoof) {
  const seconds = 20
  const rate = SR
  const n = seconds * rate
  const out = { l: new Float32Array(n), r: new Float32Array(n), n, rate, seconds }
  const addTrack = (track, start, end, gain, fadeIn = 0.7, fadeOut = 0.7, offset = 0) => {
    for (let i = 0; i < n; i++) {
      const t = i / rate
      if (t < start || t > end) continue
      const env = Math.min(
        smoothstep(start, start + fadeIn, t),
        1 - smoothstep(end - fadeOut, end, t),
      )
      if (env <= 0) continue
      const src = (((i + Math.round(offset * rate)) % track.n) + track.n) % track.n
      out.l[i] += track.l[src] * gain * env
      out.r[i] += track.r[src] * gain * env
    }
  }
  addTrack(tracks.day, 0, 13.4, 0.85, 0.6, 1.0)
  addTrack(tracks.night, 12.2, 20, 0.9, 1.0, 0.8)
  addTrack(tracks.street, 0, 4.4, 0.55, 0.5, 0.7)
  addTrack(tracks.street, 4.0, 9.4, 0.2, 0.6, 0.7)
  addTrack(tracks.woods, 0, 4.4, 0.42, 0.5, 0.7)
  addTrack(tracks.woods, 9.0, 13.6, 0.5, 0.6, 0.8)
  addTrack(tracks.market, 3.8, 9.4, 0.85, 0.7, 0.8)
  addTrack(tracks.water, 9.0, 14.2, 0.75, 0.8, 1.0)
  addTrack(tracks.water, 14.0, 20, 0.28, 1.0, 0.8)
  addTrack(tracks.nightAmb, 12.4, 20, 0.8, 1.0, 0.8)
  // A few soft hoofbeats during the riding/street opening.
  for (let i = 0; i < 6; i++) {
    const start = 0.85 + i * 0.47
    const offset = i % 4
    for (let k = 0; k < Math.round(0.26 * hoof.rate); k++) {
      const idx = Math.round(start * rate) + Math.round((k / hoof.rate) * rate)
      if (idx >= n) continue
      const env = Math.min(1, start + 0.26 - idx / rate > 0 ? 1 : 0)
      const v = hoof.samples[Math.round(offset * 0.32 * hoof.rate) + k] * 0.5 * env
      out.l[idx] += v
      out.r[idx] += v
    }
  }
  let peak = 0
  for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(out.l[i]), Math.abs(out.r[i]))
  const gain = peak > 0 ? 0.86 / peak : 1
  for (let i = 0; i < n; i++) {
    out.l[i] *= gain
    out.r[i] *= gain
  }
  return out
}

function fileDurationApprox(file, bitrateKbps, rate) {
  // The MP3 header and ID3 tags are small; this is only a sanity estimate.
  return statSync(file).size
}

async function main() {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..')
  const outDir = join(root, 'public', 'audio')
  const previewDir = join(root, '.local', 'audio-preview')
  mkdirSync(outDir, { recursive: true })
  mkdirSync(previewDir, { recursive: true })
  const onlyArg = process.argv.find((arg) => arg.startsWith('--only='))
  const only = onlyArg ? new Set(onlyArg.slice('--only='.length).split(',')) : undefined
  const want = (name) => !only || only.has(name)

  console.log('Synthesizing 城阙志 original score and ambient beds…')
  const tracks = {}
  const summary = []
  if (want('bgm-day')) {
    const { buf, stats: s } = renderBgm('day')
    tracks.day = buf
    const file = join(outDir, 'bgm-day.mp3')
    encodeMp3(
      file,
      [buf.l, buf.r],
      SR,
      96,
      '城阙志 · 日间配乐（现代原创）',
      '现代原创配乐，历史氛围演绎，非唐代音乐实录',
    )
    summary.push(['bgm-day.mp3', buf.seconds, s, statSync(file).size])
  }
  if (want('bgm-night')) {
    const { buf, stats: s } = renderBgm('night')
    tracks.night = buf
    const file = join(outDir, 'bgm-night.mp3')
    encodeMp3(
      file,
      [buf.l, buf.r],
      SR,
      96,
      '城阙志 · 夜间配乐（现代原创）',
      '现代原创配乐，历史氛围演绎，非唐代音乐实录',
    )
    summary.push(['bgm-night.mp3', buf.seconds, s, statSync(file).size])
  }
  const ambient = [
    ['market', 'amb-market.mp3', renderMarket, '市集低声人群与细碎器物'],
    ['street', 'amb-street.mp3', renderStreet, '主街风与远处行旅'],
    ['woods', 'amb-woods.mp3', renderWoods, '林荫稀疏鸟声与叶响'],
    ['water', 'amb-water.mp3', renderWater, '近水水声'],
    ['night', 'amb-night.mp3', renderNight, '夜间虫鸣与微风'],
  ]
  for (const [key, file, render, label] of ambient) {
    if (!want(file.replace('.mp3', '')) && !want(key)) continue
    const { buf, stats: s } = render()
    tracks[key === 'night' ? 'nightAmb' : key] = buf
    const path = join(outDir, file)
    encodeMp3(
      path,
      [buf.l, buf.r],
      SR,
      72,
      '城阙志 · 环境音（原创合成）',
      label + '；现代原创程序合成，非实地录音',
    )
    summary.push([file, buf.seconds, s, statSync(path).size])
  }
  let hoof
  if (want('hoof')) {
    hoof = renderHoofBank()
    const file = join(outDir, 'hoof.mp3')
    encodeMp3(
      file,
      [hoof.samples],
      hoof.rate,
      64,
      '城阙志 · 蹄声（原创合成）',
      '现代原创离线合成蹄声',
    )
    let peak = 0
    for (const v of hoof.samples) peak = Math.max(peak, Math.abs(v))
    summary.push(['hoof.mp3', hoof.seconds, { rms: 0, peak, seam: 0 }, statSync(file).size])
  }

  // Only build the audition mix when the full set is available.
  const previewPath = join(previewDir, 'soundscape-preview.wav')
  if (
    tracks.day &&
    tracks.night &&
    tracks.market &&
    tracks.street &&
    tracks.woods &&
    tracks.water &&
    tracks.nightAmb &&
    hoof
  ) {
    const preview = mixPreview(tracks, hoof)
    writeWav(previewPath, [preview.l, preview.r], SR)
    console.log('Wrote audition mix:', previewPath)
  }

  let total = 0
  for (const file of readdirSync(outDir)) {
    if (/\.(mp3|wav|ogg|m4a|flac)$/i.test(file)) total += statSync(join(outDir, file)).size
  }
  for (const [file, seconds, s, size] of summary) {
    console.log(
      file.padEnd(18),
      seconds.toFixed(2).padStart(7) + 's',
      (size / 1024).toFixed(0).padStart(6) + ' KiB',
      'rms ' + s.rms.toFixed(3),
      'peak ' + s.peak.toFixed(3),
      'seam ' + s.seam.toFixed(4),
    )
  }
  console.log('Total audio in public/audio:', (total / 1024 / 1024).toFixed(2), 'MiB')
  if (total >= 6 * 1024 * 1024) throw Error('Audio budget exceeded 6 MiB')
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main()
}
