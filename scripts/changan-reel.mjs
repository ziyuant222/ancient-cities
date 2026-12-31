// Real WebGL frames from the dev viewer. No source plates or offline scenes.
import { chromium } from '@playwright/test'
import { mkdirSync, writeFileSync } from 'node:fs'
const dir = process.env.OUT || '.local/changan-frames'
const cuts = []
const fps = 24,
  probe = Number(process.env.SAMPLE || 1)
const width = Number(process.env.WIDTH || 1920),
  height = (width * 9) / 16
if (!Number.isInteger(probe) || probe < 1 || !Number.isInteger(height) || width < 720)
  throw Error('Invalid SAMPLE or WIDTH')
mkdirSync(dir, { recursive: true })
const b = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || 'chrome',
  args: ['--enable-unsafe-swiftshader'],
})
const p = await b.newPage({
  viewport: { width, height },
  deviceScaleFactor: 1,
  reducedMotion: 'no-preference',
})
let error
p.on('pageerror', (e) => {
  error = e
  console.error(e)
})
p.on('console', (m) => {
  if (m.type() === 'error') error = new Error(m.text().slice(0, 730))
})
const cdp = await p.context().newCDPSession(p)
await p.addInitScript(() => {
  const raf = requestAnimationFrame.bind(window)
  window.requestAnimationFrame = (cb) => {
    if (cb.name === 'frame') {
      window.animate = cb
      return 0
    }
    return raf(cb)
  }
})
let id = 0
const hold = async (...keys) =>
  p.evaluate((keys) => {
    const nav = window.nav
    nav.held.clear()
    if (keys.length) nav.onInput()
    for (const k of keys) nav.held.add(k)
  }, keys)
const save = async () => {
  if (error) throw error
  const { data } = await cdp.send('Page.captureScreenshot', {
    format: 'jpeg',
    quality: 97,
    fromSurface: true,
  })
  writeFileSync(dir + '/' + String(id).padStart(4, '0') + '.jpg', Buffer.from(data, 'base64'))
}
const play = async (n, look = [0, 0]) => {
  for (let i = 0; i < n; i++) {
    const snap = id % probe === 0
    const s = await p.evaluate(
      async ({ i, n, fps, look, snap, id }) => {
        const t = window.nav.travel
        const f = (s) => s * s * (3 - 2 * s),
          k = f((i + 1) / n) - f(i / n)
        if (look[0] || look[1]) {
          t.yaw += k * look[0]
          t.pitch += k * look[1]
        }
        window.t += 1000 / fps
        window.animate(window.t)
        window.recordLine(id)
        if (snap) await new Promise((ok) => requestAnimationFrame(() => ok()))
        return [t.mode, t.x, t.z, t.speed, t.blocked]
      },
      { i, n, fps, look, snap, id },
    )
    if (id % fps === 0)
      console.log(id, ...s.map((k) => (typeof k === 'number' ? +k.toFixed(2) : k)))
    if (snap) await save()
    id++
  }
}
try {
  await p.goto('http://127.0.0.1:5196/?city=changan')
  await p.waitForFunction(
    () => window.animate && window.v?.pen && document.querySelector('#loading').hidden,
  )
  await p.evaluate(async () => {
    await document.fonts.ready
    await window.v.textures.pending()
    window.lines = []
    window.recordLine = (frame) => {
      const line = window.v.activity.speaking
      if (!line) return
      const { id, key, age, strength, left, label } = line
      window.lines.push({ frame, id, key, age, strength, left, label })
    }
    window.t = 11200
    window.animate(window.t)
  })
  await p.mouse.move(112, 285)
  // 224 frames of ordinary play at the default start.
  if (!process.env.NO_PLAY) {
    await play(52)
    await p.keyboard.press('f')
    await play(27)
    await hold('KeyW', 'ShiftLeft')
    await play(88, [0, 0.083])
    await hold('KeyW')
    await play(25, [-0.08, 0.01])
    await hold()
    await play(32, [-0.747, 0.051])
  } else id = 224
  // The same lenses, paths and cast as the real-time C tour. Render in
  // scene time, independently of the PNG/JPEG encoder and display speed.
  if (!process.env.PLAY_ONLY) {
    const shots = await p.evaluate(async () => {
      const { v, nav } = window
      nav.leaveWalk(false)
      document.querySelector('#stage').classList.add('quietView')
      const { sequence, compose } = await import('/src/scene/tang/journey.ts')
      window.compose = compose
      return sequence
    })
    await p.waitForTimeout(470)
    for (const shot of shots) {
      const { id: name, frames: n } = shot
      const key = await p.evaluate(
        (shot) => window.v.activity.cue(shot.id, shot.time, shot.frames / 24),
        shot,
      )
      cuts.push({ name, frame: id, frames: n })
      console.log(name, id, '-', id + n - 1)
      for (let i = 0; i < n; i++, id++) {
        if (id % probe !== 0) continue
        await p.evaluate(
          async ({ shot, i, id, fps, key }) => {
            const { v } = window
            v.lighting(shot.night, 2)
            window.compose(v, shot, i / (shot.frames - 1), true)
            v.draw(11200 + (1000 * (id + 1)) / fps, key + i / fps)
            window.recordLine(id)
            await new Promise((ok) => requestAnimationFrame(() => ok()))
          },
          { shot, i, id, fps, key },
        )
        await save()
      }
    }
  }
  if (probe === 1) {
    const lines = await p.evaluate(() => window.lines)
    writeFileSync(
      dir + '/record.json',
      JSON.stringify({ frames: id, fps, cuts, lines }, null, 2) + '\n',
    )
  }
  console.log('frames', id, 'fps', fps)
} finally {
  await b.close()
}
