// Long-running input test using the development build's read-only inspection handles.
// Local Chrome only. No proposals are submitted and no production endpoints are required.
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { chromium } from '@playwright/test'
const root = process.argv[2] || 'http://127.0.0.1:5196/'
const out = '.local/walkthrough/'
await mkdir(out, { recursive: true })
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || 'chrome',
  args: ['--enable-unsafe-swiftshader'],
})
const p = await browser.newPage({
  viewport: { width: 1280, height: 800 },
  reducedMotion: 'no-preference',
})
const failures = []
p.on('pageerror', (e) => failures.push(e.message))
p.on('console', (m) => {
  if (m.type() === 'error') failures.push(m.text().slice(0, 200))
})
p.setDefaultTimeout(15500)
const click = async (key) => {
  const target = p.locator('[data-action="' + key + '"]:visible').last()
  if (!(await target.count())) await p.locator('#quick [data-action="menu"]').click()
  await target.click()
}
const selectCity = async (id) => {
  await p.locator('#quick [data-action="menu"]').click()
  await p.locator('#cities [data-city="' + id + '"]').click()
}
const shot = (name) => p.screenshot({ path: out + name + '.jpg', quality: 88 })
const until = async (z) =>
  p.waitForFunction((z) => window.v.camera.position.z <= z, z, { timeout: 27000 })
const stats = () =>
  p.evaluate(() => {
    const v = window.v
    return {
      camera: v.camera.position.toArray().map((n) => n.toFixed(1)),
      instances: v.pen.stats.instances,
      calls: v.renderer.info.render.calls,
      geometries: v.renderer.info.memory.geometries,
      textures: v.renderer.info.memory.textures,
    }
  })
try {
  await p.goto(root)
  await p.waitForFunction(() => window.v?.pen && document.querySelector('#loading').hidden)
  await p.mouse.move(600, 355)
  await p.mouse.down()
  await p.mouse.move(770, 400, { steps: 9 })
  await p.mouse.up()
  await p.mouse.wheel(0, -120)
  await p.waitForTimeout(120)
  assert.ok(await p.evaluate(() => Math.abs(window.v.pose[4] - window.v.pen.city.home[4]) > 5))
  await click('home')
  await p.waitForFunction(() => !window.nav.animation)
  await click('tour')
  await p.waitForFunction(() => new URL(location.href).searchParams.get('site') === 'danfeng')
  await click('pause')
  await shot('tour')
  await click('stop')
  for (const [id, mid, end, minY] of [
    ['changan', -276, -310, 10],
    ['bianjing', 120, 82, 1.8],
    ['linan', 34, -28, 1.8],
    ['beijing', -79, -94, 8],
  ]) {
    await selectCity(id)
    await click('walk')
    await p.keyboard.down('Shift')
    await p.keyboard.down('w')
    await until(mid)
    await shot(id + '-mid')
    await until(end)
    await p.keyboard.up('w')
    await p.keyboard.up('Shift')
    await p.waitForTimeout(270)
    const data = await stats()
    assert.ok(+data.camera[1] >= minY, id + ' elevation ' + data.camera[1])
    console.log(id, JSON.stringify(data))
    await shot(id + '-end')
    await click('walk')
    await p.waitForFunction(() => !window.nav.animation)
  }
  await selectCity('beijing')
  await p.waitForTimeout(400)
  const baseline = await stats()
  for (let i = 0; i < 2; i++)
    for (const id of ['changan', 'linan', 'bianjing', 'beijing']) {
      await selectCity(id)
      await p.waitForTimeout(180)
    }
  const after = await stats()
  assert.ok(
    after.geometries <= baseline.geometries + 2 && after.textures <= baseline.textures + 2,
    'Retained GPU resources after switches',
  )
  console.log(
    'Three.js memory before and after 8 city switches',
    baseline.geometries,
    baseline.textures,
    after.geometries,
    after.textures,
  )
  assert.deepEqual(failures, [])
} finally {
  await browser.close()
}
