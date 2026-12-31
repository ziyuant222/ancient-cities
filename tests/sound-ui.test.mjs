import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'vite'

const vite = await createServer({
  configFile: false,
  logLevel: 'error',
  appType: 'custom',
  optimizeDeps: { noDiscovery: true, include: [] },
  server: { middlewareMode: true, hmr: false, ws: false, watch: null },
})
after(() => vite.close())
const { DEFAULT_PREFERENCES } = await vite.ssrLoadModule('/src/scene/audio/preferences.ts')

test('initial sound panel matches the shared quiet defaults and sequential handoff copy', async () => {
  const original = globalThis.document
  let panel
  const camp = {
    querySelector: () => null,
    append: (element) => {
      panel = element
    },
  }
  globalThis.document = {
    querySelector: (selector) => (selector === '#camp' ? camp : null),
    createElement: () => ({ setAttribute() {} }),
  }
  try {
    const { mountSoundControls } = await vite.ssrLoadModule('/src/ui/chrome.ts')
    mountSoundControls()
    assert.ok(panel)
    for (const layer of ['music', 'ambient', 'voice']) {
      const match = panel.innerHTML.match(new RegExp(`value="(\\d+)" data-sound-volume="${layer}"`))
      assert.ok(match, layer)
      assert.equal(Number(match[1]), Math.round(DEFAULT_PREFERENCES[layer + 'Volume'] * 100), layer)
    }
    assert.match(panel.innerHTML, /昼夜交替，先淡出再淡入/)
    assert.match(panel.innerHTML, /微风打底，附近环境声为主/)
    assert.match(panel.innerHTML, /Kevin MacLeod/)
    assert.match(panel.innerHTML, /CC BY 4\.0/)
    assert.match(panel.innerHTML, /audio\/SOURCES\.md/)
    assert.doesNotMatch(panel.innerHTML, /现代原创配乐/)
  } finally {
    globalThis.document = original
  }
})
