// Turn the scene's own timed events into a stereo stem and optional subtitles.
// Use only with a complete capture (SAMPLE=1). Pan and attenuation come from
// each recorded simulation frame, never from an inferred camera position.
import { readFileSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
const [, , dir, shot] = process.argv
if (!dir) throw Error('node scripts/reel-audio.mjs <frames-directory> [shot]')
const { fps, frames, cuts, lines } = JSON.parse(readFileSync(join(dir, 'record.json'), 'utf8'))
const cut = shot ? cuts.find((c) => c.name === shot) : { frame: 0, frames }
if (!cut || !fps || !cut.frames) throw Error('Missing cut or frame rate')
const { frame: begin, frames: count } = cut
const folder = 'src/scene/people/'
const book = JSON.parse(readFileSync(folder + 'lines.json', 'utf8'))
const rate = 24000
const pcm = execFileSync(
  'ffmpeg',
  [
    '-nostdin',
    '-v',
    'error',
    '-i',
    folder + 'street.mp3',
    '-ar',
    String(rate),
    '-ac',
    '1',
    '-f',
    'f32le',
    '-',
  ],
  { maxBuffer: 32 * 1024 ** 2 },
)
const bank = new Float32Array(pcm.buffer, pcm.byteOffset, pcm.length / 4)
const mix = new Float32Array(2 * Math.round((count * rate) / fps))
const events = new Map()
for (const line of lines) {
  if (line.frame < begin || line.frame >= begin + count) continue
  if (!events.has(line.id)) events.set(line.id, [])
  events.get(line.id).push(line)
}
function stamp(t) {
  return new Date(Math.round(t * 1000)).toISOString().slice(11, 23).replace('.', ',')
}
const captions = []
let last = 0
for (const group of events.values()) {
  const first = group[0],
    tail = group.at(-1)
  const clip = book[first.key]
  const offset = (first.frame - begin) / fps - first.age
  const from = Math.max(0, offset)
  const end = Math.min(count / fps, offset + clip.duration, (tail.frame - begin + 1) / fps)
  if (
    from < last - 0.001 ||
    end - from < clip.duration * 0.9 ||
    group.length !== tail.frame - first.frame + 1
  )
    throw Error(
      'Check partial, overlapping or interrupted line: ' + first.key + ' @ ' + first.frame,
    )
  last = end
  captions.push(
    [captions.length + 1, stamp(from) + ' --> ' + stamp(end), first.label + '　' + clip.words].join(
      '\n',
    ),
  )
  console.log(first.frame, tail.frame, first.key, first.label, clip.words)
  for (let s = Math.round(from * rate); s < Math.round(end * rate); s++) {
    const t = s / rate
    const q = Math.max(0, t * fps + begin - first.frame)
    const i = Math.min(group.length - 1, Math.floor(q))
    const a = group[i],
      b = group[i + 1] ?? a
    const u = q - i
    const pan = a.left + (b.left - a.left) * u
    const gain =
      0.89 *
      (a.strength + (b.strength - a.strength) * u) *
      Math.max(0, Math.min(1, (t - from) / 0.003, (end - t) / 0.006))
    const value = bank[Math.round((clip.start + t - offset) * rate)] * gain
    if (!Number.isFinite(value) || Math.abs(value) > 1) throw Error('Invalid level in ' + first.key)
    mix[2 * s] = value * Math.cos(((1 + pan) * Math.PI) / 4)
    mix[2 * s + 1] = value * Math.sin(((1 + pan) * Math.PI) / 4)
  }
}
const out = join(dir, shot || 'dialogue')
writeFileSync(out + '.srt', captions.join('\n\n') + '\n')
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
    '2',
    '-i',
    'pipe:0',
    '-ar',
    '48000',
    '-c:a',
    'pcm_s16le',
    out + '.wav',
  ],
  { input: Buffer.from(mix.buffer) },
)
console.log(
  count +
    ' frames, ' +
    captions.length +
    ' lines at ' +
    fps +
    ' fps, first image ' +
    String(begin).padStart(4, '0') +
    '.jpg',
)
