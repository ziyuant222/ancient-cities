// Prepare verified creator recordings, never synthesized substitute music.
// Usage: node scripts/prepare-music.mjs [--source-dir=/path/to/cache]
// Downloads only the two pinned MP3s when absent; requires curl, ffmpeg, ffprobe.
import { execFileSync, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const out = join(root, 'public/audio')
const evidence = join(root, '.local/retry/music')
const sourceArg = process.argv.find((arg) => arg.startsWith('--source-dir='))
const cache = sourceArg ? resolve(sourceArg.slice('--source-dir='.length)) : join(evidence, 'sources')
mkdirSync(cache, { recursive: true })
mkdirSync(evidence, { recursive: true })
const manifest = JSON.parse(readFileSync(join(out, 'music-licenses.json'), 'utf8'))
const sha256 = (path) => createHash('sha256').update(readFileSync(path)).digest('hex')
const probe = (path) => JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration,size', '-of', 'json', path], { encoding: 'utf8' })).format
function ffmpeg(args) {
  const result = spawnSync('ffmpeg', ['-nostdin', '-hide_banner', '-y', ...args], { encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 })
  if (result.status !== 0) throw new Error(result.stderr || String(result.error))
  return result.stderr
}
function loudness(log) {
  const blocks = log.match(/\{[^{}]*"input_i"[^{}]*\}/g)
  if (!blocks?.length) throw new Error('FFmpeg loudnorm measurements missing')
  return JSON.parse(blocks.at(-1))
}
const report = { ffmpeg: execFileSync('ffmpeg', ['-version'], { encoding: 'utf8' }).split('\n')[0], tracks: [] }
for (const track of manifest.tracks) {
  const source = join(cache, track.sourceCacheName)
  if (!existsSync(source)) {
    const partial = source + '.part'
    execFileSync('curl', ['--fail', '--location', '--show-error', '--max-time', '600', '--max-filesize', '10000000', '--output', partial, track.sourceURL], { stdio: 'inherit' })
    if (sha256(partial) !== track.sourceSha256) throw new Error('Source SHA-256 mismatch: ' + track.title)
    renameSync(partial, source)
  }
  if (sha256(source) !== track.sourceSha256) throw new Error('Source SHA-256 mismatch: ' + track.title)
  const original = probe(source)
  const duration = Number(original.duration)
  const fade = `afade=t=in:d=0.02,afade=t=out:st=${(duration - 0.02).toFixed(6)}:d=0.02`
  const target = 'loudnorm=I=-24:TP=-3:LRA=11'
  const first = ffmpeg(['-i', source, '-af', `${fade},${target}:print_format=json`, '-f', 'null', '-'])
  const measured = loudness(first)
  const normalize = `${target}:measured_I=${measured.input_i}:measured_TP=${measured.input_tp}:measured_LRA=${measured.input_lra}:measured_thresh=${measured.input_thresh}:offset=${measured.target_offset}:linear=true:print_format=json`
  const output = join(out, track.file)
  const temporary = join(evidence, track.file)
  const second = ffmpeg(['-i', source, '-af', `${fade},${normalize}`, '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', '128k', '-ar', '44100', '-ac', '2', '-metadata', `title=${track.title}`, '-metadata', `artist=${track.artist}`, '-metadata', `copyright=${track.credit} ${track.license}`, '-metadata', `comment=Full recording; loudness normalized and 20ms edge fades. Source: ${track.sourcePage}`, temporary])
  const processing = loudness(second)
  if (processing.normalization_type !== 'linear') throw new Error('Refusing dynamic compression; review source loudness: ' + track.title)
  const analysis = loudness(ffmpeg(['-i', temporary, '-af', `${target}:print_format=json`, '-f', 'null', '-']))
  if (Number(analysis.input_tp) > -3 || Math.abs(Number(analysis.input_i) + 24) > 1) throw new Error('Final loudness outside permitted range')
  const outputInfo = probe(temporary)
  renameSync(temporary, output)
  report.tracks.push({ file: track.file, sourceDuration: duration, outputDuration: Number(outputInfo.duration), outputBytes: Number(outputInfo.size), outputSha256: sha256(output), measuredLUFS: Number(analysis.input_i), measuredTruePeak: Number(analysis.input_tp), measuredLRA: Number(analysis.input_lra), normalization: processing.normalization_type, filter: `${fade},${normalize}` })
  writeFileSync(join(evidence, track.file + '.ffmpeg.txt'), first + '\n' + second)
  // Audition excerpts only; production always retains the complete composition.
  const excerpt = track.file === 'bgm-day.mp3' ? 32 : 40
  ffmpeg(['-i', output, '-t', String(excerpt), '-af', `afade=t=out:st=${excerpt - 2}:d=2`, '-c:a', 'libmp3lame', '-b:a', '128k', join(evidence, track.file === 'bgm-day.mp3' ? 'day-audition.mp3' : 'night-audition.mp3')])
}
writeFileSync(join(evidence, 'preparation-report.json'), JSON.stringify(report, null, 2) + '\n')
console.log(JSON.stringify(report, null, 2))
