// Follow actors directly on the routes selected by the city data. Only the
// camera is being directed here. All gestures and steps come from gameplay.
import { chromium } from '@playwright/test'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
const shots = [
  { city: 'changan', index: 158, t: 16.51, frames: 149, a: -0.597, b: 0.104, d: 3.691, h: 1.35 },
  { city: 'bianjing', index: 0, t: 7.18, frames: 94, a: -1.376, b: -0.853, d: 3.412, h: 1.19 },
  { city: 'linan', index: 95, t: 6.31, frames: 105, a: -0.971, b: -1.554, d: 3.701, h: 1.3 },
  { city: 'beijing', index: 1, t: 6.07, frames: 84, a: 0.174, b: 1.056, d: 3.283, h: 1.62 },
]
const dir = process.env.OUT || '.local/cast-frames'
const width = +(process.env.WIDTH || 1920)
const sample = +(process.env.SAMPLE || 1)
if (!Number.isInteger(sample) || sample < 1 || width < 720 || !Number.isInteger((width * 9) / 16))
  throw Error('Invalid WIDTH or SAMPLE')
const root = process.argv[2] || 'http://127.0.0.1:5196/'
const fps = 24
const cuts = [],
  lines = []
let frame = 0
await mkdir(dir, { recursive: true })
const b = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || 'chrome',
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const p = await b.newPage({
    viewport: { width, height: (width * 9) / 16 },
    deviceScaleFactor: 1,
    reducedMotion: 'no-preference',
  })
  let error
  p.on('pageerror', (e) => (error = e))
  p.on('console', (m) => {
    if (m.type() === 'error') error = Error(m.text().slice(0, 500))
  })
  const cdp = await p.context().newCDPSession(p)
  await p.addInitScript(() => {
    const raf = requestAnimationFrame.bind(window)
    window.requestAnimationFrame = (cb) => {
      if (cb.name === 'frame') {
        window.tick = cb
        return 0
      }
      return raf(cb)
    }
  })
  for (const shot of shots) {
    const { city, frames } = shot
    if (process.env.CITIES && !process.env.CITIES.split(',').includes(city)) continue
    const key = city + '-' + shot.index
    cuts.push({ frame, name: key, frames })
    await p.goto(new URL('?city=' + city + '&mode=horse', root).href)
    await p.waitForFunction(
      () => window.tick && window.v?.pen && document.querySelector('#loading').hidden,
    )
    await p.evaluate(
      async ({ shot, fps }) => {
        const { v, nav } = window
        await v.textures.pending()
        await document.fonts.ready
        window.tick(8210)
        nav.leaveWalk(false)
        document.querySelector('#stage').classList.add('quietView')
        const { camera: c, pen, activity: scene } = v
        const { track } = await import('/src/scene/activity.ts')
        const { progress } = await import('/src/scene/people/itinerary.ts')
        const { index, t, frames, a, b, d, h } = shot
        const actor = scene.actors[index]
        if (!actor) throw Error('Check the route indices for ' + shot.city)
        const plan = actor.errand
        const boat = ['sail', 'skiff'].includes(actor.route.kind)
        c.fov = boat ? 42 : 37
        c.near = 0.05
        c.far = 26000
        c.updateProjectionMatrix()
        v.fog.density = 0.00082
        v.film.focus.value = d
        v.lighting(0, 2)
        scene.cue('study', t, frames / fps)
        window.viewStep = (j) => {
          const f = j / (frames - 1),
            time = t + j / fps
          const motion = plan && progress(plan, time)
          const partner = plan?.companion && scene.actors[index + 1]?.errand
          let u = actor.phase + time * actor.speed
          if (plan) {
            u = plan.origin + motion.metres / plan.path
            if (partner)
              u = 0.5 * (u + partner.origin + progress(partner, time).metres / partner.path)
          }
          let { x, z, yaw } = track(actor.route, u - Math.floor(u))
          const y = boat ? 0.96 : pen.ground.height(x, z)
          if (y === null) throw Error('Unavailable ground at ' + index)
          if (boat) {
            const k = actor.k * (actor.route.kind === 'sail' ? 1.185 : 0.985)
            x += k * (-0.919 * Math.cos(yaw) + 4.192 * Math.sin(yaw))
            z += k * (0.919 * Math.sin(yaw) + 4.192 * Math.cos(yaw))
          }
          const theta = yaw + a + (b - a) * (f * f * (3 - 2 * f)),
            dist = d + 0.265 * (0.5 - f)
          c.position.set(x + dist * Math.sin(theta), y + h + 0.128 * f, z + dist * Math.cos(theta))
          c.lookAt(x, y + (boat ? 0.779 : 0.93), z)
          c.updateMatrixWorld()
          v.pose = [x, z, 1.49, 48, (theta * 180) / Math.PI, 0]
          pen.showNearby(c)
          v.shadows()
          v.draw(18000 + (j * 1000) / fps, time)
          const person = scene.crowd.present.find((a) => a.person === scene.citizens[index])
          if (!person) throw Error('Actor missing from shot ' + index)
          const line = scene.speaking
          if (!line) return
          const { id, key, age, strength, left, label } = line
          return { id, key, age, strength, left, label }
        }
      },
      { shot, fps },
    )
    for (let j = 0; j < frames; j++, frame++) {
      const line = await p.evaluate((j) => window.viewStep(j), j)
      if (line) lines.push({ ...line, frame, id: key + '/' + line.id })
      if (j % sample === 0 || j === frames - 1) {
        const { data } = await cdp.send('Page.captureScreenshot', {
          format: 'jpeg',
          quality: 96,
          fromSurface: true,
        })
        await writeFile(
          join(dir, String(frame).padStart(4, '0') + '.jpg'),
          Buffer.from(data, 'base64'),
        )
      }
      if (error) throw error
    }
    console.log(
      key,
      frames,
      'frames',
      Array.from(new Set(lines.filter((l) => l.id.startsWith(key + '/')).map((l) => l.key))),
    )
  }
  await writeFile(
    join(dir, 'record.json'),
    JSON.stringify({ frames: frame, fps, cuts, lines }, null, 2) + '\n',
  )
} finally {
  await b.close()
}
