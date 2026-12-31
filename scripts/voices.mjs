// Build one seekable voice bank and a 25 Hz envelope for mouth motion.
// Only authored dialogue is packed. No character models, microphones or services required at runtime.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { execFileSync as run } from 'node:child_process'
import { join } from 'node:path'
const dir = process.argv[2]
if (!dir)
  throw Error(
    'Usage: node scripts/voices.mjs <folder containing voiced WAV takes and optional lines.json>',
  )
const manifest = join(dir, 'lines.json')
const clips = JSON.parse(
  readFileSync(
    existsSync(manifest) ? manifest : new URL('./cast/lines.json', import.meta.url),
    'utf8',
  ),
)
const rate = 24000,
  block = rate / 25
const output = [],
  book = {}
let samples = 0
const space = Buffer.alloc(2 * block * 4)
for (const [key, [words, voices]] of Object.entries(clips)) {
  for (const voice of voices) {
    const id = key + '-' + voice
    const bytes = run('ffmpeg', [
      '-nostdin',
      '-v',
      'error',
      '-i',
      join(dir, id + '.wav'),
      '-ar',
      '24000',
      '-ac',
      '1',
      '-af',
      'highpass=f=76,atempo=' + (key === 'potAnswer' ? 1.133 : 1.014),
      '-f',
      's16le',
      '-',
    ])
    const all = new Int16Array(bytes.buffer, bytes.byteOffset, bytes.length / 2)
    const first = all.findIndex((x) => Math.abs(x) > 290)
    const last = all.findLastIndex((x) => Math.abs(x) > 290)
    if (last - first < rate * 0.29) throw Error('Empty take ' + id)
    const audio = all.slice(Math.max(0, first - 0.052 * rate), last + 0.113 * rate)
    const volume = []
    let peak = 0,
      mean = 0
    for (let i = 0; i < audio.length; i++) {
      const n = Math.abs(audio[i])
      peak = Math.max(peak, n)
      mean += n * n
    }
    const gain = Math.min(30800 / peak, 3640 / Math.sqrt(mean / audio.length))
    for (let i = 0; i < audio.length; i++) {
      audio[i] = Math.round(audio[i] * gain * Math.min(1, i / 160, (audio.length - i) / 540))
      volume[Math.floor(i / block)] = (volume[Math.floor(i / block)] || 0) + audio[i] ** 2
    }
    const mouth = volume
      .map((x) =>
        Math.round(
          Math.min(1, Math.max(0, (Math.sqrt(x / block) - 130) / 5600) ** 0.59) * 15,
        ).toString(16),
      )
      .join('')
    samples += space.length / 2
    book[id] = {
      words,
      start: +(samples / rate).toFixed(5),
      duration: +(audio.length / rate).toFixed(5),
      mouth,
      articulation: '',
    }
    output.push(space, Buffer.from(audio.buffer))
    samples += audio.length
  }
}
output.push(space)
const dest = 'src/scene/people/'
run(
  'ffmpeg',
  [
    '-nostdin',
    '-v',
    'error',
    '-y',
    '-f',
    's16le',
    '-ar',
    '24000',
    '-ac',
    '1',
    '-i',
    'pipe:0',
    '-c:a',
    'libmp3lame',
    '-b:a',
    '80k',
    '-map_metadata',
    '-1',
    '-metadata',
    'title=城阙志 · 街巷人声（AI 合成对白）',
    dest + 'street.mp3',
  ],
  { input: Buffer.concat(output) },
)
writeFileSync(dest + 'lines.json', JSON.stringify(book, null, 2) + '\n')
console.log(
  Object.keys(book).length + ' takes, ' + (samples / rate).toFixed(1) + 's. Pottery:',
  book['potAsk-f'],
  book['potAnswer-m'],
)
