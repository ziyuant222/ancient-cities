import { chromium } from '@playwright/test'
import { strict as assert } from 'node:assert'
import { mkdir, readFile } from 'node:fs/promises'
import { canCover } from '../src/catalog.mjs'
import { load } from './store.mjs'
import { parseProposal, applyProposal } from '../src/validate.mjs'
const output = '.local/browser/'
await mkdir(output, { recursive: true })
const root = process.argv[2] || 'http://127.0.0.1:5196/'
const all = load()
const errors = []
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || 'chrome',
  args: ['--enable-unsafe-swiftshader'],
})
async function page(w, h) {
  const p = await browser.newPage({
    viewport: { width: w, height: h },
    hasTouch: w <= 600,
    reducedMotion: 'reduce',
  })
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 650))
  })
  p.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.url() + ' HTTP ' + r.status())
  })
  p.setDefaultTimeout(9000)
  await p.goto(root, { timeout: 60000, waitUntil: 'load' })
  await p.locator('#loading').waitFor({ state: 'hidden', timeout: 30000 })
  return p
}
const action = async (p, k) => {
  const target = p.locator('[data-action="' + k + '"]:visible').last()
  if (!(await target.count()) && (await p.locator('#camp [data-action="' + k + '"]').count()))
    await p.locator('#quick [data-action="menu"]').click()
  await target.click()
}
const selectCity = async (p, id) => {
  await p.locator('#caption [data-action=menu]').click()
  const tab = p.locator('#cities [data-city="' + id + '"]')
  if (await tab.count()) await tab.click()
  else {
    await action(p, 'cities')
    await p.locator('#modal [data-city="' + id + '"]').click()
  }
}
const shot = async (p, name) => {
  await p.waitForTimeout(240)
  await p.screenshot({ path: output + name + '.jpg', quality: 90 })
}
async function preview(p, actionName) {
  await p.locator('#builder [type=submit]').click()
  if (await p.locator('#modal .warning:visible').count())
    throw Error(await p.locator('#modal .warning:visible').first().textContent())
  await p.locator('#proposal-bar').waitFor()
  await shot(p, 'proposal-' + actionName)
  await action(p, 'send')
  assert.equal(await p.locator('#issue').getAttribute('href'), null)
  assert.ok((await p.locator('.change-list li').count()) > 0)
  if (actionName === 'edit') await shot(p, 'changes')
  await p.locator('#consent').check()
  const target = new URL(await p.locator('#issue').getAttribute('href'))
  assert.equal(
    target.origin + target.pathname,
    'https://github.com/ziyuant222/ancient-cities/issues/new',
  )
  const promise = p.waitForEvent('download')
  await action(p, 'export')
  const d = await promise,
    name = output + actionName + '.json'
  await d.saveAs(name)
  const prop = parseProposal(await readFile(name, 'utf8'))
  assert.equal(prop.action, actionName)
  const result = applyProposal(all, prop)
  if (target.searchParams.has('body'))
    assert.deepEqual(prop, parseProposal(target.searchParams.get('body')))
  await action(p, 'close')
  await action(p, 'discard')
  console.log(
    'validated locally',
    actionName,
    result.id,
    result.sites.length,
    'issue URL characters',
    target.href.length,
  )
  return prop
}
async function input(p, fields) {
  for (const [name, value] of Object.entries(fields))
    await p
      .locator('#builder [name="' + name + '"]')
      .first()
      .fill(value)
}
async function mapPoints(page, points) {
  const board = page.locator('#paper')
  const box = await board.boundingBox()
  for (const [x, z] of points)
    await board.click({ position: { x: box.width * x, y: box.height * z } })
}
try {
  const p = await page(1440, 900)
  for (const city of all.slice().sort((a, b) => b.id.localeCompare(a.id))) {
    await selectCity(p, city.id)
    if (await p.locator('#stage[data-mode=horse]').count()) await action(p, 'switch')
    assert.equal(await p.locator('#stage').getAttribute('data-mode'), 'bird')
    await shot(p, city.id)
    if (city.id === 'bianjing') {
      await action(p, 'night')
      await shot(p, 'bianjing-night')
      await action(p, 'night')
    }
    assert.equal(await p.locator('#caption h1').innerText(), city.name)
    await p.keyboard.press('f')
    assert.equal(await p.locator('#stage').getAttribute('data-mode'), 'horse')
    await shot(p, city.id + '-horse')
    if (city.id === 'linan') {
      const photo = p.waitForEvent('download')
      await p.keyboard.press('p')
      const saved = await photo
      assert.match(saved.suggestedFilename(), /^城阙志-临安-horse-.*[.]png$/)
      await saved.saveAs(output + 'photo.png')
      const png = await readFile(output + 'photo.png')
      assert.equal(png.subarray(1, 4).toString(), 'PNG')
      assert.ok(png.readUInt32BE(16) >= 900 && png.length > 90000)
      await action(p, 'night')
      await p.locator('#status').waitFor({ state: 'hidden' })
      await shot(p, 'linan-night-ride')
      await action(p, 'night')
    }
    await p.keyboard.press('f')
    assert.equal(await p.locator('#stage').getAttribute('data-mode'), 'bird')
    await action(p, 'atlas')
    assert.equal(await p.locator('.map-menu .entry').count(), city.sites.length)
    if (city.id === 'changan') await shot(p, 'atlas')
    await p.locator('.map-menu .entry').first().click()
    assert.equal(await p.locator('#panel h2').innerText(), city.sites[0].name)
    assert.ok(await p.locator('#panel .cite a').count())
    await action(p, 'next')
    assert.equal(await p.locator('#panel h2').innerText(), city.sites[1 % city.sites.length].name)
    await action(p, 'close')
    await action(p, 'home')
    await action(p, 'walk')
    await p.keyboard.down('w')
    await p.waitForTimeout(520)
    await p.keyboard.up('w')
    await shot(p, city.id + '-walk')
    await action(p, 'walk')
    await action(p, 'tour')
    await action(p, 'next')
    await action(p, 'pause')
    await action(p, 'stop')
    await action(p, 'home')
    console.log(city.id, 'home, atlas, sources, walk, tour')
  }
  await selectCity(p, 'changan')
  await action(p, 'layers')
  await action(p, 'landmarks')
  assert.equal(new URL(p.url()).searchParams.get('view'), 'landmarks')
  await action(p, 'layers')
  await action(p, 'scene')
  assert.equal(new URL(p.url()).searchParams.has('view'), false)
  await action(p, 'night')
  await p.waitForTimeout(1200)
  await shot(p, 'night')
  await action(p, 'night')
  await action(p, 'contribute')
  await shot(p, 'contributions')
  await action(p, 'changeSite')
  assert.equal(await p.locator('select[name=roof]').inputValue(), 'greyGreen')
  assert.equal(await p.locator('[name=roofSource]:checked').count(), 1)
  assert.equal(await p.locator('[name=levels]').inputValue(), '1')
  await p.locator('[name=levels]').fill('2')
  await p.locator('[name=roofSource]').nth(2).check()
  await input(p, { text: '测试修订，只在本机预览。', reason: '本地检查檐数与屋面出处。' })
  await shot(p, 'edit')
  const edited = await preview(p, 'edit')
  assert.equal(edited.site.levels, 2)
  assert.deepEqual(edited.site.roof, { material: 'greyGreen', evidence: 3 })
  await action(p, 'contribute')
  await action(p, 'addSite')
  const fields = {
    name: '测试亭',
    text: '本地添加地标测试',
    uncertain: '只用于本地预览',
    sourceTitle: '演示资料',
    sourceURL: 'https://example.org/record',
    claim: '只说明测试数据流程',
    reason: '只验证表单',
  }
  await input(p, fields)
  await p.locator('[name=kind]').selectOption('pavilion')
  await p.locator('#map-edit svg').click({ position: { x: 108, y: 205 } })
  const extra = await preview(p, 'add')
  assert.notDeepEqual(extra.site.at, [45, -45])
  await action(p, 'contribute')
  await action(p, 'editLayout')
  const reference = {
    sourceTitle: fields.sourceTitle,
    sourceURL: fields.sourceURL,
    claim: fields.claim,
    reason: fields.reason,
  }
  await mapPoints(p, [
    [0.11, 0.08],
    [0.28, 0.044],
    [0.46, 0.054],
  ])
  await shot(p, 'map-editor')
  await p.locator('#record').click()
  await p.locator('#layer').selectOption('zones')
  await p.locator('#feature').selectOption('garden')
  await mapPoints(p, [
    [0.215, 0.051],
    [0.34, 0.095],
  ])
  await p.locator('#record').click()
  await p.locator('#undo-step').click()
  await mapPoints(p, [
    [0.22, 0.062],
    [0.34, 0.095],
  ])
  await p.locator('#record').click()
  await p.locator('#layer').selectOption('lakes')
  await mapPoints(p, [
    [0.12, 0.065],
    [0.14, 0.08],
    [0.2, 0.06],
  ])
  await input(p, reference)
  const layout = await preview(p, 'layout')
  assert.deepEqual(
    layout.edits.map((e) => e.layer),
    ['ways', 'zones', 'lakes'],
  )
  await action(p, 'contribute')
  await action(p, 'loadLast')
  await action(p, 'resume')
  assert.ok((await p.locator('#steps').textContent()).includes('3 项'))
  await action(p, 'close')
  await action(p, 'discard')
  await action(p, 'contribute')
  await action(p, 'newCity')
  await input(p, {
    cityName: '测试城',
    cityId: 'fixture-city',
    era: '示例',
    period: '示例年代',
    summary: '本地测试',
    intro: '测试开源流程',
    ...fields,
  })
  await p.locator('[name=theme]').selectOption('lake')
  await shot(p, 'new-city')
  await preview(p, 'new')
  await action(p, 'contribute')
  await p.locator('input[type=file]').setInputFiles(output + 'new.json')
  await p.locator('#proposal-bar').waitFor()
  assert.equal(await p.locator('#caption h1').innerText(), '测试城')
  await action(p, 'extendSite')
  await input(p, { ...fields, name: '第二处示例', id: 'test-gate', x: '100', z: '62' })
  await p.locator('#builder [name=kind]').selectOption('gate')
  await input(p, { bays: '7', passages: '5', levels: '1' })
  await p.locator('#builder [name=roof]').selectOption('green')
  await p.locator('#builder [name=roofSource]').first().check()
  await p.locator('#builder [type=submit]').click()
  await action(p, 'extendMap')
  await mapPoints(p, [
    [0.22, 0.054],
    [0.36, 0.042],
  ])
  await input(p, reference)
  await p.locator('#builder [type=submit]').click()
  await action(p, 'send')
  const save = p.waitForEvent('download')
  await action(p, 'export')
  await (await save).saveAs(output + 'expanded.json')
  const expanded = parseProposal(await readFile(output + 'expanded.json', 'utf8'))
  assert.equal(expanded.city.sites.length, 2)
  const gate = expanded.city.sites.find((s) => s.id === 'test-gate')
  assert.equal(gate.passages, 5)
  assert.equal(gate.levels, 1)
  assert.deepEqual(gate.roof, { material: 'green', evidence: 1 })
  assert.equal(expanded.city.plan.evidence.length, 1)
  applyProposal(all, expanded)
  await action(p, 'close')
  await action(p, 'resume')
  assert.equal(await p.locator('input[name=cityName]').inputValue(), '测试城')
  await action(p, 'close')
  await action(p, 'discard')
  await p.close()
  const m = await page(390, 844)
  await shot(m, 'mobile')
  await m.locator('#dock [data-action=switch]').tap()
  assert.equal(await m.locator('#stage').getAttribute('data-mode'), 'horse')
  await shot(m, 'mobile-horse')
  const cdp = await m.context().newCDPSession(m)
  const touch = (type, touchPoints = []) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints })
  const contact = async (selector, id = 0) => {
    const r = await m.locator(selector).boundingBox()
    return { x: r.x + r.width / 2, y: r.y + r.height / 2, id }
  }
  const stick = await contact('#joystick'),
    run = await contact('[data-hold=Boost]', 1)
  await touch('touchStart', [stick])
  const forward = { ...stick, y: stick.y - 39 }
  await touch('touchMove', [forward])
  await m.waitForFunction(() => Number(document.querySelector('#speed').textContent) >= 8)
  await touch('touchStart', [forward, run])
  await m.waitForFunction(() => Number(document.querySelector('#speed').textContent) >= 34)
  await touch('touchEnd')
  await m.waitForFunction(() => document.querySelector('#speed').textContent === '0')
  await m.locator('#dock [data-action=switch]').tap()
  assert.equal(await m.locator('#stage').getAttribute('data-mode'), 'bird')
  assert.ok(await m.locator('[data-hold=KeyE]').isVisible())
  await m.waitForFunction(() => /高度/.test(document.querySelector('#aux').textContent))
  const height = async () => Number((await m.locator('#aux').textContent()).match(/[0-9]+/)[0])
  const initial = await height()
  await touch('touchStart', [await contact('[data-hold=KeyE]')])
  await m.waitForFunction(
    (y) => Number(document.querySelector('#aux').textContent.match(/[0-9]+/)[0]) > y + 5,
    initial,
  )
  await touch('touchEnd')
  const peak = await height()
  await touch('touchStart', [await contact('[data-hold=KeyQ]')])
  await m.waitForFunction(
    (y) => Number(document.querySelector('#aux').textContent.match(/[0-9]+/)[0]) < y - 3,
    peak,
  )
  await touch('touchCancel')
  console.log('touch riding, simultaneous boost, release, ascent and descent passed')
  await selectCity(m, 'linan')
  await action(m, 'walk')
  const joystick = m.locator('#joystick')
  assert.ok(await joystick.isVisible())
  await joystick.tap({ position: { x: 50, y: 5 } })
  await action(m, 'walk')
  await action(m, 'contribute')
  await action(m, 'newCity')
  await shot(m, 'phone-form')
  assert.equal(await m.locator('#modal').evaluate((m) => m.scrollWidth <= m.clientWidth + 1), true)
  await action(m, 'close')
  await action(m, 'contribute')
  await action(m, 'editLayout')
  await shot(m, 'phone-layout')
  assert.equal(await m.locator('#modal').evaluate((m) => m.scrollWidth <= m.clientWidth + 1), true)
  await action(m, 'close')
  await selectCity(m, 'beijing')
  await action(m, 'list')
  await m.locator('#panel [data-go=qinian]').tap()
  await shot(m, 'mobile-site')
  assert.equal(await m.locator('#panel h2').innerText(), '祈年殿')
  await m.reload({ timeout: 30000 })
  await m.locator('#panel h2').waitFor()
  assert.equal(await m.locator('#panel h2').innerText(), '祈年殿')
  console.log('touch layout, form, walk controls and shared deep link ok')
  await m.close()
  const reader = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  reader.on('pageerror', (e) => errors.push(e.message))
  const refs = []
  reader.on('request', (r) => refs.push(r.url()))
  await reader.goto(new URL('?view=evidence&city=changan', root).href, { timeout: 60000 })
  await reader.locator('.source-row').first().waitFor()
  await shot(reader, 'evidence')
  assert.ok(
    !refs.some((path) => /three\/build|\/assets\/(geometry|graphics)-/.test(path)),
    'The evidence route must avoid 3D dependencies',
  )

  await reader.locator('[data-filter=屋面待考]').click()
  const pending = all
    .find((c) => c.id === 'changan')
    .sites.filter((s) => canCover(s.kind) && !s.roof)
    .map((s) => s.id)
  assert.ok(pending.length)
  assert.equal(new URL(reader.url()).searchParams.get('roof'), 'open')
  await reader.reload({ timeout: 60000 })
  await reader.locator('[data-filter=屋面待考][aria-pressed=true]').waitFor()
  assert.deepEqual(
    await reader.locator('.source-row').evaluateAll((rows) => rows.map((r) => r.dataset.go)),
    pending,
  )
  await reader.locator('.source-row').first().click()
  assert.match(await reader.locator('#modal').innerText(), /屋面用材待考/)
  await action(reader, 'close')
  await reader.locator('.filters [data-filter=""]').click()
  assert.ok(!new URL(reader.url()).searchParams.has('roof'))
  await reader.locator('input[type=search]').fill('绿琉璃剪边')
  await reader.locator('.source-row[data-go=hanyuan]').waitFor()
  await reader.locator('input[type=search]').fill('')
  console.log('pending roofs, shareable filter and material search ok')
  await reader.locator('[data-filter=考古]').click()
  await reader.locator('input[type=search]').fill('五桥')
  await reader.locator('.source-row[data-go=zhuque]').click()
  assert.equal(await reader.locator('#modal h2').innerText(), '朱雀大街五桥')
  await action(reader, 'close')
  await reader.locator('[data-city=beijing]').click()
  const markers = reader.locator('.map-plate [data-go]')
  assert.equal(await markers.count(), all.find((c) => c.id === 'beijing').sites.length)
  await shot(reader, 'beijing-evidence')
  for (const marker of await markers.all()) {
    const name = await marker.getAttribute('aria-label')
    await marker.click()
    assert.equal(await reader.locator('#modal h2').innerText(), name)
    await action(reader, 'close')
  }
  await reader.close()
  const backup = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || 'chrome',
    args: ['--disable-webgl'],
  })
  try {
    const fallback = await backup.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true })
    fallback.on('pageerror', (e) => errors.push(e.message))
    await fallback.goto(root, { timeout: 60000 })
    await fallback.locator('.source-row').first().waitFor()
    assert.ok(await fallback.locator('#three').isHidden())
    await shot(fallback, 'phone-evidence')
    await fallback.locator('.source-row[data-go=hanyuan]').click()
    await action(fallback, 'edit')
    await input(fallback, { text: '本地轻量模式示例', reason: '检查图文编辑' })
    await fallback.locator('#builder [type=submit]').click()
    await fallback.locator('#proposal-bar').waitFor()
    const bar = await fallback.locator('#proposal-bar').boundingBox()
    assert.ok(bar.x >= 0 && bar.x + bar.width <= 390, 'Preview bar fits mobile')
    await action(fallback, 'discard')
  } finally {
    await backup.close()
  }
  console.log('evidence search, all Beijing markers, WebGL-disabled editing and 3D layers ok')
  assert.deepEqual(errors, [])
} finally {
  console.log('Browser errors:', errors)
  await browser.close()
}
