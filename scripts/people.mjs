// Exercise the same page, Web Audio graph and HUD on the dev server or Pages.
import { chromium } from '@playwright/test'
import assert from 'node:assert/strict'
import { mkdir, readFile } from 'node:fs/promises'
const book = JSON.parse(await readFile('src/scene/people/lines.json', 'utf8'))
const root = process.argv[2] || 'http://127.0.0.1:5196/'
const dir = '.local/cast/qa'
await mkdir(dir, { recursive: true })
const b = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || 'chrome',
  args: ['--enable-unsafe-swiftshader'],
})
const errors = []
// Match the voice bank's basename, not the new amb-street.mp3 environment bed.
const source = /(?:^|\/)street(?:-[a-z0-9_-]+)?\.mp3(?:[?#]|$)/i
try {
  for (const [width, height, still = false] of [
    [1440, 864],
    [390, 844],
    [852, 393],
    [900, 700, true],
  ]) {
    const p = await b.newPage({
      viewport: { width, height },
      hasTouch: width < 1000,
      reducedMotion: still ? 'reduce' : 'no-preference',
    })
    p.setDefaultTimeout(17000)
    const requests = []
    p.on('pageerror', (e) => errors.push(e.message))
    p.on('console', (e) => {
      if (e.type() === 'error' || e.text().includes('GL_INVALID'))
        errors.push(e.text().slice(0, 333))
    })
    p.on('response', (r) => {
      if (r.status() >= 400) errors.push([r.status(), r.url()])
      if (
        source.test(r.url()) &&
        !r.url().includes('import') &&
        !r.url().includes('url') &&
        r.headers()['content-type']?.includes('audio')
      )
        requests.push(r.url())
    })
    // A first-time listener can enable sound after seeing a caption, and the
    // download can outlast the first sentence. Neither should cut its opening.
    if (width === 852)
      await p.route(/\/street(?:-[a-z0-9_-]+)?\.mp3$/i, async (route) => {
        await new Promise((done) => setTimeout(done, 1650))
        await route.continue()
      })
    // Sample the playback graph, never a microphone. A successful network
    // response alone does not tell us whether anything was actually played.
    await p.addInitScript(() => {
      const state = (window.voiceTrace = { active: 0, peak: 0, starts: 0, stops: 0, offsets: [] })
      const connect = AudioNode.prototype.connect
      AudioNode.prototype.connect = function (output, ...args) {
        const result = connect.call(this, output, ...args)
        if (output === this.context.destination) {
          const meter = this.context.createAnalyser(),
            samples = new Float32Array(meter.fftSize)
          connect.call(this, meter)
          setInterval(() => {
            meter.getFloatTimeDomainData(samples)
            state.peak = Math.max(state.peak, ...samples)
          }, 24)
        }
        return result
      }
      for (const key of ['start', 'stop']) {
        const original = AudioBufferSourceNode.prototype[key]
        AudioBufferSourceNode.prototype[key] = function (...args) {
          const value = original.apply(this, args)
          if (key === 'start') state.offsets.push(args[1])
          state[key + 's']++
          state.active += key === 'start' ? 1 : -1
          if (state.active > 1) throw Error('Overlapping voices')
          return value
        }
      }
    })
    const shot = '?city=changan&mode=cinema&shot=shawl'
    await p.goto(new URL(shot, root).href, { timeout: 68000 })
    await p.locator('#loading').waitFor({ state: 'hidden', timeout: 55000 })
    const speak = p.locator('#quick [data-action=voices]'),
      pause = p.locator('#dock [data-action=pause]')
    const text = p.locator('#utterance')
    assert.equal(await speak.getAttribute('aria-pressed'), 'false')
    assert.equal(requests.length, 0)
    if (width === 852) await text.waitFor({ state: 'visible' })
    if (width > 1000) await p.keyboard.press('b')
    else await speak.tap()
    assert.equal(await speak.getAttribute('aria-pressed'), 'true')
    // Music can reach the meter while a slow voice download is still pending.
    // A real voice buffer start, rather than total mixed amplitude, proves that
    // the sentence has begun and gives us an offset to check below.
    await p.waitForFunction(
      () => window.voiceTrace.offsets.length > 0 && window.voiceTrace.peak > 0.012,
    )
    const check = async (key) => {
      assert.ok((await text.innerText()).includes(key))
      const [box, controls] = await Promise.all([
        text.boundingBox(),
        p.locator('#dock').boundingBox(),
      ])
      assert.ok(
        box &&
          controls &&
          box.x > 0 &&
          box.y > 0 &&
          box.x + box.width <= width &&
          box.y + box.height + 3 < controls.y,
        JSON.stringify([box, controls]),
      )
    }
    const missing = (await p.evaluate(() => window.voiceTrace.offsets[0])) - book['potAsk-f'].start
    assert.ok(Math.abs(missing) < 0.15, 'Missing ' + missing.toFixed(3) + ' s from the first line')
    await check('能配成一对')
    if (width > 1000) {
      await pause.click()
      await p.waitForFunction(() => window.voiceTrace.active === 0)
      const before = await text.innerText()
      await p.waitForTimeout(325)
      assert.equal(await text.innerText(), before)
      await pause.click()
      await p.waitForFunction(() => window.voiceTrace.active === 1)
      await p.keyboard.press('h')
      await text.waitFor({ state: 'hidden' })
      await p.keyboard.press('h')
    }
    await p.waitForFunction(() =>
      document.querySelector('#utterance:not([hidden]) b')?.textContent.includes('釉色'),
    )
    await check('釉色')
    if (still) {
      assert.equal(new URL(p.url()).searchParams.get('shot'), 'shawl')
      assert.equal(await pause.locator('span').textContent(), '继续')
    }
    await p.screenshot({ path: dir + '/shawl-' + width + '.jpg', quality: 93 })
    const trace = await p.evaluate(() => window.voiceTrace)
    assert.ok(trace.starts >= 2 && trace.peak > 0.012)
    await speak.click()
    await p.waitForFunction(() => window.voiceTrace.active === 0)
    assert.equal(await speak.getAttribute('aria-pressed'), 'false')
    assert.equal(requests.length, 1)
    if (width > 1000) {
      await p.locator('#dock [data-action=next]').click()
      await p.waitForFunction(
        () => !document.querySelector('#utterance:not([hidden]) b')?.textContent.includes('釉色'),
      )
      await p.keyboard.press('f')
      assert.equal(await p.locator('#stage').getAttribute('data-mode'), 'horse')
      await p.keyboard.press('f')
      assert.equal(await p.locator('#stage').getAttribute('data-mode'), 'bird')
    }
    console.log(
      width + '×' + height,
      'one bank, two speakers, first line offset +' +
        missing.toFixed(3) +
        ' s, peak ' +
        trace.peak.toFixed(3) +
        ', captions clear',
    )
    await p.close()
  }
  assert.deepEqual(errors, [])
} finally {
  await b.close()
}
