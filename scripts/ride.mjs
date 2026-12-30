// Exercise continuous travel on the running dev server, with real key and pointer input.
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { chromium } from '@playwright/test'
const origin = process.argv[2] || 'http://127.0.0.1:5196/'
const out = '.local/rides/'
await mkdir(out, { recursive: true })
const b = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || 'chrome',
  args: ['--enable-unsafe-swiftshader'],
})
const page = await b.newPage({
  viewport: { width: 1280, height: 760 },
  reducedMotion: 'no-preference',
})
let errors = []
page.on('pageerror', (e) => errors.push(String(e)))
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text().slice(0, 400))
})
page.setDefaultTimeout(27500)
const press = (k) => page.keyboard.press(k)
const shot = (id) => page.screenshot({ path: out + id + '.jpg', quality: 90 })
const state = () =>
  page.evaluate(() => {
    const v = window.v,
      n = window.nav,
      t = n.travel
    return {
      city: v.pen.city.id,
      mode: n.mode,
      x: t.x,
      y: t.y,
      z: t.z,
      yaw: t.yaw,
      v: t.speed,
      crane: t.bird.group.visible,
      horse: t.horse.group.visible,
      floor: v.pen.ground.height(t.x, t.z),
      roof: v.pen.skyline.at(t.x, t.z),
      blocked: t.blocked,
      gr: v.renderer.info.memory,
    }
  })
async function until(mode) {
  await page.waitForFunction((m) => window.nav.mode === m && !window.nav.travel.moving, mode)
}
try {
  await page.goto(origin)
  await page.waitForFunction(() => window.v && document.querySelector('#loading').hidden)
  await page.evaluate(() => {
    window.failures = []
    window.frames = []
    function sample(now) {
      const t = window.nav.travel,
        p = window.v.pen
      if (t.mode === 'bird' && t.y < p.skyline.at(t.x, t.z) + 0.3)
        window.failures.push(['roof', t.x, t.z, t.y])
      if (t.mode === 'horse' && p.ground.height(t.x, t.z) === null)
        window.failures.push(['water', t.x, t.z])
      if (!window.videosample) {
        const original = window.v.film.draw
        window.videosample = true
        window.v.film.draw = function (...params) {
          original.apply(this, params)
          window.frames.push(performance.now())
        }
      }
      requestAnimationFrame(sample)
    }
    requestAnimationFrame(sample)
  })
  for (const [i, id, mid, end, min] of [
    [1, 'changan', 865, 819, 17],
    [2, 'bianjing', 120, 78, 0.1],
    [3, 'linan', 32, -26, 0.1],
    [4, 'beijing', -78, -95, 6],
  ]) {
    await press(String(i))
    await page.waitForFunction((id) => window.v.pen.city.id === id, id)
    if ((await state()).mode === 'bird') await press('f')
    await until('horse')
    const start = await state()
    assert.ok(start.horse && !start.crane)
    await page.evaluate(() => (window.frames.length = 0))
    await page.keyboard.down('Shift')
    await page.keyboard.down('w')
    await page.waitForFunction((z) => window.nav.travel.z <= z, mid)
    const ridge = await state()
    if (id === 'bianjing') assert.ok(ridge.y > 7)
    await shot(id + '-ride')
    await page.waitForFunction((z) => window.nav.travel.z <= z || window.nav.travel.blocked, end)
    await page.keyboard.up('w')
    await page.keyboard.up('Shift')
    const perf = await page.evaluate(() => {
      const f = window.frames
      return [f.length, Math.round((1000 * f.length) / (f.at(-1) - f[0]))]
    })
    const stop = await state()
    console.log(id, 'riding frames and fps', perf, 'z', stop.z, 'elevation', stop.y)
    assert.ok(stop.z <= end && stop.y >= min, id + ' stopped ' + JSON.stringify(stop))
    await press('f')
    await until('bird')
    const air = await state()
    assert.ok(air.crane && !air.horse)
    assert.ok(Math.abs(air.z - stop.z) < 1.9 && Math.abs(air.yaw - stop.yaw) < 0.01)
    await page.keyboard.down('e')
    await page.keyboard.down('d')
    await page.waitForTimeout(690)
    await page.keyboard.up('d')
    await page.keyboard.up('e')
    await page.waitForTimeout(490)
    const high = await state()
    assert.ok(
      high.y > air.y + 2 && Math.abs(high.yaw - air.yaw) > 0.22,
      id + ' ascent ' + JSON.stringify(high),
    )
    await page.keyboard.down('q')
    await page.keyboard.down('w')
    await page.waitForTimeout(1460)
    await page.keyboard.up('w')
    await page.keyboard.up('q')
    await page.waitForTimeout(420)
    const fly = await state()
    assert.ok(
      fly.y < high.y && Math.hypot(fly.x - high.x, fly.z - high.z) > 7,
      id + ' flight ' + JSON.stringify(fly),
    )
    await shot(id + '-bird')
    await press('f')
    await until('horse')
    const back = await state()
    assert.ok(back.floor !== null && Math.abs(fly.yaw - back.yaw) < 0.025)
    assert.ok(Math.hypot(back.x - fly.x, back.z - fly.z) < 50, 'landing not near path')
    console.log(
      id,
      'air height',
      air.y,
      high.y,
      fly.y,
      'landing offset',
      Math.hypot(back.x - fly.x, back.z - fly.z),
    )
    await press('r')
    // Exercise the actual rider at a fixed simulation rate, not just point samples
    // on the height field. Include both bent passages of the Meridian Gate.
    const corridors = await page.evaluate((id) => {
      const n = window.nav,
        v = window.v,
        t = n.travel
      const keys = new Set(['ShiftLeft', 'KeyW'])
      const straight = (x, z, yaw, distance) => {
        t.begin('horse', undefined, [x, z, yaw], true)
        for (let i = 0; i < 480; i++) {
          t.update(1 / 60, keys, [0, 0])
          if (t.blocked || v.pen.ground.height(t.x, t.z) === null)
            throw Error('Blocked in ' + id + ' at ' + t.x + ', ' + t.z)
          if (Math.hypot(x - t.x, z - t.z) >= distance) return
        }
        throw Error('Horse did not finish')
      }
      const five = [-2, -1, 0, 1, 2]
      if (id === 'beijing') {
        for (const i of five) {
          straight(i * 17 * 0.68, 134, 0, 51)
          if (Math.abs(i) === 2) straight(0, 18, -Math.sign(i) * 90, Math.abs(i) * 17 * 0.59)
          straight(i * 17 * 0.59, Math.abs(i) === 2 ? 18 : 40, 0, Math.abs(i) === 2 ? 44 : 66)
        }
        return 10
      } else if (id === 'changan' || id === 'bianjing') {
        const gates =
          id === 'changan'
            ? [
                [0, 5451.7, 8, 16],
                [2110, -3200, (74.5 + 8.5) / 6, 24],
                [0, 431.7, (65 + 6.5) / 6, 16],
              ]
            : [[0, -177, 71.5 / 6, 8]]
        for (const [x, z, pitch, run] of gates)
          for (const i of five) straight(x + i * pitch, z + run, 0, 2 * run)
        if (id === 'changan') {
          for (const x of [-14.15, 0, 13.95]) straight(x, -1666, 0, 28)
          for (const x of [-1, 1]) straight(x * 58, 1667, -90 * x, 14)
          for (const i of five) straight(17 * i, 1661, 0, 44)
          straight(2110 - 34, -3709, 0, 75)
          straight(2110 + 34, -3709, 0, 75)
        }
        return gates.length * 5 + (id === 'changan' ? 3 : 0)
      }
      return 0
    }, id)
    if (corridors) console.log(id, corridors, 'passages ridden')
  }
  const violations = await page.evaluate(() => window.failures)
  assert.equal(violations.length, 0, JSON.stringify(violations.slice(0, 2)))
  assert.deepEqual(errors, [])
  console.log(
    'Continuous horse, climb, bank, glide, descend and safe landing passed in all four cities.',
  )
} catch (e) {
  console.log(await state().catch(() => null))
  await shot('failure').catch(() => null)
  throw e
} finally {
  await b.close()
}
