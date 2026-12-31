import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
import test from 'node:test'

const root = new URL('../', import.meta.url)

test('legacy synthesis refuses replacement music even when explicitly requested', () => {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'music-guard-')))
  try {
    mkdirSync(join(dir, 'scripts'))
    copyFileSync(new URL('scripts/audio-synth.mjs', root), join(dir, 'scripts/audio-synth.mjs'))
    const result = spawnSync(process.execPath, [join(dir, 'scripts/audio-synth.mjs'), '--only=bgm-day'], { encoding: 'utf8', timeout: 800 })
    assert.match(result.stderr, /Licensed music is read-only/)
    assert.equal(result.status, 1)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('both shipped compositions have exact-recording CC BY attribution and pinned hashes', () => {
  const manifest = JSON.parse(readFileSync(new URL('public/audio/music-licenses.json', root)))
  assert.equal(manifest.tracks.length, 2)
  for (const track of manifest.tracks) {
    assert.equal(track.license, 'https://creativecommons.org/licenses/by/4.0/')
    assert.equal(track.artist, 'Kevin MacLeod')
    assert.match(track.sourcePage, /incompetech\.com.*isrc=USUAN/)
    assert.match(track.sourceSha256, /^[a-f0-9]{64}$/)
    const bytes = readFileSync(new URL('public/audio/' + track.file, root))
    assert.equal(createHash('sha256').update(bytes).digest('hex'), track.outputSha256)
    assert.ok(track.outputDuration > 110 && track.outputDuration < 210)
    assert.ok(track.measuredLUFS >= -25 && track.measuredLUFS <= -23)
    assert.ok(track.measuredTruePeak <= -3)
  }
})
