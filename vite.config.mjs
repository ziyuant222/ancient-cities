import { defineConfig } from 'vite'
import { load } from './scripts/store.mjs'
import { readFileSync } from 'node:fs'
export default defineConfig({
  base: './',
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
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
        emit('LICENSE.txt', readFileSync('cities/LICENSE', 'utf8'))
        emit('README.md', readFileSync('cities/README.md', 'utf8'))
      },
    },
  ],
})
