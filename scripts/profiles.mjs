// Build the CC0 head atlas at the native texel density of all four skins.
// All ages and body shapes share the same MakeHuman UV islands.
import { execFileSync } from 'node:child_process'
import { writeFileSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
const folder = process.argv[2]
if (!folder) throw Error('node scripts/profiles.mjs <directory containing core.zip>')
const skins = ['young_asian_male', 'young_asian_female', 'old_asian_male', 'young_caucasian_male']
const tmp = mkdtempSync(join(tmpdir(), 'capital-'))
try {
  const input = []
  for (const skin of skins) {
    const file = join(tmp, skin + '.png')
    const bytes = execFileSync(
      'unzip',
      ['-p', join(folder, 'core.zip'), 'skins/' + skin + '/*png'],
      { maxBuffer: 32 * 1024 * 1024 },
    )
    if (bytes.readUInt32BE(16) !== 2048 || bytes.readUInt32BE(20) !== 2048)
      throw Error('bad map size')
    writeFileSync(file, bytes)
    input.push('-i', file)
  }
  const atlas = skins.map((_, i) => `[${i}:v]crop=736:1384:1304:368[c${i}]`).join(';')
  execFileSync('ffmpeg', [
    '-loglevel',
    'error',
    '-y',
    ...input,
    '-filter_complex',
    atlas + ';[c0][c1]hstack[a];[c2][c3]hstack[b];[a][b]vstack',
    '-frames:v',
    '1',
    join(tmp, 'faces.png'),
  ])
  execFileSync('cwebp', [
    '-quiet',
    '-q',
    '94',
    join(tmp, 'faces.png'),
    '-o',
    'public/film/faces.webp',
  ])
} finally {
  rmSync(tmp, { recursive: true, force: true })
}
