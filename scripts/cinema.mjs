import { chromium } from '@playwright/test'
import { strict as assert } from 'node:assert'
import { mkdir } from 'node:fs/promises'
import { load } from './store.mjs'

const landmarkCount = load().find((entry) => entry.id === 'changan').sites.length

const root = process.argv[2] || 'http://127.0.0.1:5196/'
const out = '.local/cinema'
const frames = [
  'market',
  'tea',
  'wares',
  'shawl',
  'camel',
  'street',
  'span',
  'horses',
  'avenue',
  'daci',
  'tablet',
  'gate',
  'chiwei',
  'hanyuan',
  'threshold',
  'longshou',
  'corridor',
  'pavilion',
  'lotustile',
  'lotus',
  'dance',
  'anfu',
  'dusk',
]
const errors = []
await mkdir(out, { recursive: true })
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || 'chrome',
  args: ['--enable-unsafe-swiftshader'],
})
async function view(width, height, moving = false) {
  const p = await browser.newPage({
    viewport: { width, height },
    hasTouch: width < 750,
    reducedMotion: moving ? 'no-preference' : 'reduce',
  })
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 520))
  })
  p.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.status() + ' ' + r.url())
  })
  p.setDefaultTimeout(16000)
  await p.goto(new URL('?city=changan&mode=cinema' + (moving ? '&shot=horses' : ''), root).href, {
    timeout: 60000,
  })
  await p.locator('#loading').waitFor({ state: 'hidden', timeout: 45000 })
  await p.evaluate(() => document.fonts.ready.then(() => null))
  return p
}
const query = (p, key) => new URL(p.url()).searchParams.get(key)
const next = (p) => p.locator('#dock [data-action="next"]').click()
const waitFrames = (p) =>
  p.evaluate(
    () => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => ok()))),
  )
try {
  for (const [width, height] of [
    [1440, 810],
    [393, 852],
  ]) {
    const p = await view(width, height)
    const collected = new Set()
    for (const frame of frames) {
      const shot = query(p, 'shot')
      assert.equal(shot, frame)
      await waitFrames(p)
      await p.locator('#tour-text [data-go]').waitFor({ state: 'visible' })
      const box = await p.locator('#tour-text').boundingBox()
      assert.ok(
        box.x >= -1 && box.y >= 0 && box.x + box.width <= width + 1 && box.y + box.height < height,
        JSON.stringify(box),
      )
      const title = await p.locator('#tour-text [data-go]').innerText()
      assert(!collected.has(title))
      collected.add(title)
      await p.screenshot({ path: out + '/' + width + '-' + frame + '.jpg', quality: 92 })
      await next(p)
    }
    assert.equal(query(p, 'shot'), frames[0])
    await p.locator('#dock [data-action="prev"]').click()
    assert.equal(query(p, 'shot'), 'dusk')
    await p.locator('#tour-text [data-go]').click()
    await p.locator('#panel').waitFor({ state: 'visible' })
    assert.equal(query(p, 'site'), 'xishi')
    assert.equal(query(p, 'mode'), null)
    await p.keyboard.press('Escape')
    await p.locator('#atlas').click()
    await p.locator('dialog [data-action="cinema"]').click()
    assert.equal(query(p, 'shot'), 'market')
    await p.keyboard.press('f')
    assert.equal(await p.locator('#stage').getAttribute('data-mode'), 'horse')
    await p.keyboard.press('f')
    assert.equal(await p.locator('#stage').getAttribute('data-mode'), 'bird')
    await p.keyboard.press('c')
    assert.equal(query(p, 'shot'), 'market')
    await p.keyboard.press('2')
    assert.equal(query(p, 'mode'), null)
    assert.notEqual(query(p, 'city'), 'changan')
    await p.keyboard.press('c')
    assert.equal(query(p, 'shot'), null)
    await p.close()
    console.log(
      width +
        ' × ' +
        height +
        ' · ' +
        collected.size +
        ' shots, wrap, site, map, mount, switch passed',
    )
  }
  const map = await view(1440, 810)
  await map.keyboard.press('Escape')
  await map.locator('#atlas').click()
  await map.locator('dialog [data-action="overview"]').click()
  const scale = map.locator('#city-span')
  for (const [width, height] of [
    [1440, 810],
    [393, 852],
  ]) {
    await map.setViewportSize({ width, height })
    await waitFrames(map)
    await scale.waitFor({ state: 'visible' })
    await map.waitForFunction(
      () =>
        document.querySelector('#city-span').getAttribute('aria-label').includes('8.65') &&
        document.querySelector('#city-span').width === innerWidth,
    )
    assert.equal(query(map, 'mode'), 'overview')
    const label = await scale.getAttribute('aria-label')
    assert(label.includes('9.72') && label.includes('8.65'))
    await map.waitForFunction(
      () => getComputedStyle(document.querySelector('#walkHint')).opacity === '0',
    )
    await map.screenshot({ path: out + '/' + width + '-outline.jpg', quality: 94 })
  }
  await map.reload()
  await scale.waitFor({ state: 'visible', timeout: 45000 })
  await map.locator('#dock [data-action=horse]').click()
  await scale.waitFor({ state: 'hidden' })
  assert.equal(await map.locator('#stage').getAttribute('data-mode'), 'horse')
  assert.notEqual(query(map, 'mode'), 'overview')
  await map.goto(new URL('?city=changan&mode=cinema&shot=dance', root).href, { timeout: 60000 })
  await map.locator('#dock [data-action=horse]').waitFor({ state: 'visible', timeout: 45000 })
  assert.equal(await map.locator('#quick [data-action=night]').getAttribute('aria-label'), '日景')
  await map.keyboard.press('f')
  await map.locator('#stage.dark[data-mode=horse]').waitFor()
  assert.equal(query(map, 'site'), 'anfu')
  assert.equal(query(map, 'light'), 'night')
  assert.equal(query(map, 'mode'), 'horse')
  await map.reload()
  await map.locator('#stage.dark[data-mode=horse]').waitFor({ timeout: 45000 })
  await map.waitForFunction(() => document.querySelector('#landmark').textContent === '安福门')
  await map.keyboard.press('f')
  await map.locator('#stage.dark[data-mode=bird]').waitFor()
  assert.equal(query(map, 'mode'), 'bird')
  assert.equal(query(map, 'site'), 'anfu')
  await map.reload()
  await map.locator('#stage.dark[data-mode=bird]').waitFor({ timeout: 45000 })
  assert.equal(query(map, 'site'), 'anfu')
  await map.keyboard.press('r')
  assert.equal(query(map, 'site'), null)
  await map.close()
  console.log('Festival to horse at night, shared start, remount, reload and home passed')
  console.log('Projected wall lengths, orientation change, shared overview and return passed')
  const p = await view(1280, 720, true)
  const controls = p.locator('#dock [data-action="pause"]')
  await controls.click()
  const pos = () => p.evaluate(() => window.v?.camera.position.toArray())
  await waitFrames(p)
  const start = await pos()
  // The development build exposes the camera. On Pages, keep the shot
  // paused past its normal end to verify the same control by observation.
  await p.waitForTimeout(start ? 410 : 8100)
  assert.equal(query(p, 'shot'), 'horses')
  if (start) assert.deepEqual(await pos(), start)
  await controls.click()
  await p.waitForURL((url) => url.searchParams.get('shot') === 'avenue', { timeout: 9000 })
  await p.keyboard.press('h')
  await p.locator('#dock [data-action="next"]').evaluate((e) => e.click())
  assert.equal(query(p, 'shot'), 'daci')
  assert(await p.locator('#stage').evaluate((e) => e.classList.contains('quietView')))
  await p.keyboard.press('h')
  await p.keyboard.press('Escape')
  assert.equal(query(p, 'mode'), null)
  assert.equal(query(p, 'site'), 'dayan')
  await p.keyboard.press('t')
  assert.equal(
    await p
      .locator('#tour-text small')
      .innerText()
      .then((x) => x.includes('/ ' + landmarkCount)),
    true,
  )
  await p.close()
  console.log('Timed shots, pause, resumption, HUD-free pass, stop and regular tour passed')
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
