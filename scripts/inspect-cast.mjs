// Select real actors on the city's own routes. No staging models or separate lighting.
// Use the dev server for access to the camera, positions, batches and scene clock.
import { chromium } from '@playwright/test'
import { load } from './store.mjs'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import assert from 'node:assert/strict'

const root = process.argv[2] || 'http://127.0.0.1:5196/'
const dir = process.env.OUT || '.local/cast/review'
const cities = load().filter((c) => c.plan?.routes?.length)
const ids = process.env.CITIES?.split(',') || cities.map((c) => c.id)
const selected = ids.map((id) => {
  assert(
    cities.some((c) => c.id === id),
    'Unknown city or missing routes: ' + id,
  )
  return id
})
const errors = [],
  frames = []
await mkdir(dir, { recursive: true })
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || 'chrome',
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({
    viewport: { width: 1152, height: 704 },
    deviceScaleFactor: 1,
    reducedMotion: 'no-preference',
  })
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 380))
  })
  const cdp = await page.context().newCDPSession(page)
  await page.addInitScript(() => {
    const raf = requestAnimationFrame.bind(window)
    window.requestAnimationFrame = (cb) => {
      if (cb.name === 'frame') {
        window.tick = cb
        return 0
      }
      return raf(cb)
    }
  })
  for (const city of selected) {
    await page.goto(new URL('?city=' + city + '&mode=horse', root).href)
    await page.waitForFunction(
      () => window.tick && window.v?.pen && document.querySelector('#loading').hidden,
    )
    const samples = await page.evaluate(async () => {
      const { v, nav } = window
      await v.textures.pending()
      await document.fonts.ready
      window.tick(8210)
      nav.leaveWalk(false)
      document.querySelector('#stage').classList.add('quietView')
      const { camera: c, pen, activity: a } = v
      const { track } = await import('/src/scene/activity.ts')
      const { progress } = await import('/src/scene/people/itinerary.ts')
      const categories = new Map()
      for (const [index, q] of a.actors.entries()) {
        const category =
          q.route.kind === 'walk'
            ? q.errand.companion
              ? 'pair'
              : a.citizens[index].role
            : q.route.kind
        if (!categories.has(category)) categories.set(category, { index, category })
      }
      let now = 18000
      window.inspectActor = async ({ index, category, t, angle }) => {
        const q = a.actors[index],
          plan = q.errand
        const u = plan ? plan.origin + progress(plan, t).metres / plan.path : q.phase + t * q.speed
        const { x, z, yaw } = track(q.route, u - Math.floor(u))
        const boat = category === 'skiff' || category === 'sail'
        const y = boat ? 0.8 : pen.ground.height(x, z)
        if (y === null) throw Error(category + ' is away from the road')
        a.cue('review', t)
        // Locate the pedestrian from above first, outside the personal
        // space that makes passers-by sidestep an approaching rider.
        c.position.set(x, y + 6.2, z)
        c.updateMatrixWorld()
        a.update(t, c, false, false)
        const target = () => a.crowd.present.find((item) => item.person === a.citizens[index])
        const at = target()
        if (!at) throw Error('Missing actor: ' + category)
        // Use the actual deck or lane offset. Try the other shoulder if the
        // rail of a bridge or a wall falls between the lens and this actor.
        c.fov = boat ? 46 : 39
        c.near = 0.04
        c.far = 26000
        c.updateProjectionMatrix()
        const d = boat ? 4.12 : 3.332
        let theta,
          best = -Infinity
        for (const offset of boat ? [-0.958] : [0.497, -0.497, 0.83, -0.83, 0]) {
          const azimuth = yaw + angle + offset
          const dx = Math.sin(azimuth),
            dz = Math.cos(azimuth)
          let score = 0
          if (!boat) {
            for (const k of [0.2, 0.4, 0.6, 0.8, 1]) {
              if (!pen.ground.canStep(at.x + d * k * dx, at.z + d * k * dz, at.y)) score -= 3
            }
            for (const other of a.crowd.present) {
              if (other === at || Math.abs(other.y - at.y) > 0.85) continue
              const x = other.x - at.x,
                z = other.z - at.z
              const along = dx * x + dz * z
              if (along > 0 && along < d + 0.28 && Math.abs(dz * x - dx * z) < 0.586) score -= 10
            }
          }
          if (score > best) {
            theta = azimuth
            best = score
          }
        }
        c.position.set(at.x + d * Math.sin(theta), at.y + 1.53, at.z + d * Math.cos(theta))
        // Aim where the actor will be from this actual viewpoint.
        c.lookAt(at.x, at.y + 0.876, at.z)
        c.updateMatrixWorld()
        a.cue('review', t)
        a.update(t, c, false, false)
        const subject = target()
        if (!subject) throw Error('Lost actor: ' + category)
        c.lookAt(subject.x, subject.y + 0.876, subject.z)
        c.updateMatrixWorld()
        v.pose = [at.x, at.z, 1.49, 48, (theta * 180) / Math.PI, 0]
        v.fog.density = 0.00092
        v.film.focus.value = 0
        v.lighting(0, 2)
        pen.showNearby(c)
        v.shadows()
        a.cue('review', t)
        v.draw((now += 1300), t)
        await new Promise((ok) => requestAnimationFrame(() => ok()))
        const person = target(),
          role = person?.person.role
        const batch = a.crowd.company.panels.get(role + '-0')
        if (!person || !batch?.mesh.count)
          throw Error('Missing close-up mesh: ' + category + ' ' + role)
        if (!Number.isFinite(person.x + person.y + person.z + person.yaw))
          throw Error('Invalid transform')
        return {
          role,
          task: person.task,
          where: [person.x, person.y, person.z],
          camera: c.position.toArray(),
        }
      }
      return [...categories.values()].sort((a, b) => a.category.localeCompare(b.category))
    })
    for (const sample of samples) {
      const { category } = sample
      const count = ['pair', 'sail', 'skiff'].includes(category) ? 2 : 1
      for (let i = 0; i < count; i++) {
        const pose = { ...sample, t: 8.21 + i * 1.15, angle: i === 1 ? -0.61 : 0 }
        const image = city + '-' + category + '-' + i + '.jpg'
        const state = await page.evaluate((q) => window.inspectActor(q), pose)
        const { data } = await cdp.send('Page.captureScreenshot', {
          format: 'jpeg',
          quality: 94,
          fromSurface: true,
        })
        await writeFile(join(dir, image), Buffer.from(data, 'base64'))
        frames.push({ city, image, ...pose, ...state })
      }
    }
    assert(samples.length)
    console.log(city, samples.map((a) => a.category).join(' '))
  }
  assert.deepEqual(errors, [])
  await writeFile(join(dir, 'frames.json'), JSON.stringify(frames, null, 2) + '\n')
  console.log(frames.length, 'street views in', dir)
} finally {
  await browser.close()
}
