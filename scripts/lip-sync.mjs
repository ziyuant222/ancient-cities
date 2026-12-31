// Turn reviewed character intervals (ms) into independent jaw, rounding and
// closure curves. Rebuilding the site never needs the alignment model.
import { readFileSync, writeFileSync } from 'node:fs'
const book = 'src/scene/people/lines.json'
const clips = JSON.parse(readFileSync(book))
const times = JSON.parse(readFileSync(process.argv[2] || 'scripts/cast/syllables.json'))
const sat = (x) => Math.max(0, Math.min(1, x))
const blend = (a, b, t) => a + (b - a) * sat(t)
const ramp = (a, b, t) => {
  const u = sat((t - a) / (b - a))
  return u * u * (3 - 2 * u)
}
const digit = (x) => Math.round(15 * sat(x)).toString(16)
function vowel(s) {
  // Relative jaw excursion and lip rounding. A negative second coordinate
  // spreads the commissures. Use the syllabic vowel in zi, shi, ri etc.
  if (s === 'a') return [1, 0.02]
  if (s === 'e') return [0.66, -0.22]
  if (s === 'i') return [0.32, -0.94]
  if (s === 'v') return [0.31, 0.89]
  if (s === 'o') return [0.68, 0.865]
  if (s === 'u') return [0.325, 1]
  return [0.429, -0.19]
}
function shape(py, phase) {
  const apical = /^(zh|ch|sh|r|z|c|s)i$/.test(py)
  const parts = apical
    ? ['r']
    : (py
        .replace(/^([jqxy])u/, '$1v')
        .replace(/^w/, 'u')
        .replace(/^y(?![iv])/, 'i')
        .replace('iu', 'iou')
        .replace('ui', 'uei')
        .match(/[aeiouv]/g) ?? ['e'])
  const u = parts.length === 1 ? 0 : sat((phase - 0.086) / 0.846) * (parts.length - 1)
  const i = Math.floor(u)
  const a = vowel(parts[i]),
    b = vowel(parts[i + 1] ?? parts[i])
  return [blend(a[0], b[0], u - i), blend(a[1], b[1], u - i)]
}
function track(clip, windows) {
  if (windows.map(([c]) => c).join('') !== clip.words.replace(/[^\p{Script=Han}]/gu, ''))
    throw Error('Check the transcript: ' + clip.words)
  let result = ''
  const length = clip.duration * 1000
  let cursor = 0
  for (const [word, py, start, end] of windows) {
    if (
      !/^[a-z]+$/.test(py) ||
      !Number.isInteger(start) ||
      !Number.isInteger(end) ||
      start < cursor ||
      end <= start ||
      end > Math.ceil(length)
    )
      throw Error('Invalid timing: ' + word + ' in ' + clip.words)
    cursor = end
  }
  const strength = (i) => parseInt(clip.mouth[i] || '0', 16) / 15
  for (let i = 0; i <= Math.ceil(length / 20); i++) {
    const t = i * 20,
      q = (t + 16) / 40,
      ix = Math.floor(q)
    const energy = blend(strength(ix), strength(ix + 1), q - ix)
    let open = 0,
      round = 0,
      seal = 0,
      total = 0
    for (const [, py, begin, finish] of windows) {
      const end = Math.max(finish, begin + 38)
      const phase = sat((t + 18 - begin) / (end - begin))
      const falloff = ramp(begin - 60, begin + 2, t) * (1 - ramp(end - 42, end + 46, t))
      if (falloff < 0.001) continue
      const [y, w] = shape(py, phase)
      const consonant = /^(b|p|m)/.test(py)
      const closure = Math.min(55, (end - begin) * 0.275)
      if (consonant)
        seal = Math.max(
          seal,
          ramp(begin - 60, begin - 8, t) *
            (1 - ramp(begin + closure * 0.44, begin + closure + 23, t)),
        )
      open += falloff * y
      round += falloff * w
      total += falloff
    }
    const activity = ramp(0, 31, t) * (1 - ramp(length - 42, length, t))
    const gate = activity / Math.max(1, total)
    open = gate * open * (0.157 + 0.923 * energy ** 0.63) * (1 - seal)
    round = gate * round * (0.386 + 0.614 * energy ** 0.5) * (1 - 0.88 * seal)
    result += digit(open) + Math.round(8 + 7 * round).toString(16) + digit(seal * activity)
  }
  return result
}
for (const [key, clip] of Object.entries(clips)) {
  if (!times[key]) throw Error('Missing aligned syllables for ' + key)
  clip.articulation = track(clip, times[key])
}
writeFileSync(book, JSON.stringify(clips, null, 2) + '\n')
console.log('Mandarin articulation tracks:', Object.keys(clips).length)
