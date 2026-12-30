import { defineConfig } from 'vite'
import { evidenceRows, evidenceCsv } from './scripts/evidence.mjs'
import { load } from './scripts/store.mjs'
import { readFileSync } from 'node:fs'
export default defineConfig({
  base: './',
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('/tang/profiles.json')) return 'profiles'
          if (id.includes('/three/build/three.core')) return 'geometry'
          if (id.includes('/three/build/')) return 'graphics'
        },
      },
    },
  },
  plugins: [
    {
      name: 'city-data',
      generateBundle() {
        const cities = load()
        const emit = (name, source) =>
          this.emitFile({ type: 'asset', fileName: 'data/' + name, source })
        emit(
          'index.json',
          JSON.stringify(
            cities.map(({ id, era, name, period, sites }) => ({
              id,
              era,
              name,
              period,
              landmarks: sites.length,
              license: 'CC-BY-4.0',
              path: id + '.json',
            })),
            null,
            2,
          ),
        )
        for (const c of cities) emit(c.id + '.json', JSON.stringify(c, null, 2))
        const rows = evidenceRows(cities)
        emit('evidence.json', JSON.stringify(rows, null, 2))
        emit('evidence.csv', evidenceCsv(rows))
        const manifest = {
          schemaVersion: 1,
          version: JSON.parse(readFileSync('package.json', 'utf8')).version,
          revision: process.env.GITHUB_SHA ?? null,
          attribution: '城阙志贡献者',
          license: 'CC-BY-4.0',
          licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
          repository: 'https://github.com/ziyuant222/ancient-cities',
          cities: cities.length,
          sites: cities.reduce((n, c) => n + c.sites.length, 0),
          claims: rows.length,
          sourceLinks: new Set(rows.map((s) => s.url)).size,
          index: 'index.json',
          evidence: ['evidence.json', 'evidence.csv'],
        }
        emit('manifest.json', JSON.stringify(manifest, null, 2))
        emit('LICENSE.txt', readFileSync('cities/LICENSE', 'utf8'))
        emit('README.md', readFileSync('cities/README.md', 'utf8'))
      },
    },
  ],
})
