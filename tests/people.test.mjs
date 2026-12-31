import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createServer } from 'vite'
import * as T from 'three'
import { solve, stride } from '../src/scene/people/boris/pose.js'

const vite = await createServer({
  configFile: false,
  logLevel: 'error',
  appType: 'custom',
  optimizeDeps: { noDiscovery: true, include: [] },
  server: { middlewareMode: true, hmr: false, ws: false, watch: null },
})
after(() => vite.close())
const source = (name) => vite.ssrLoadModule('/src/scene/people/' + name + '.ts')
const { unpack } = await source('wardrobe')
const { socket, movement, stallYaw } = await source('movement')
const { Street, mouth, articulate } = await source('dialogue')
const { Neighbours, detour, progress, errand } = await source('itinerary')
const lines = JSON.parse(readFileSync('src/scene/people/lines.json'))
const roles = [
  'shawl',
  'skirt',
  'weaver',
  'lute',
  'porter',
  'official',
  'elder',
  'trader',
  'boatman',
  'scribe',
  'guard',
].sort()
const cast = new Map()
const at = (joints, i, point) => socket(new T.Vector3(), joints, i, point)
const distance = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]))

for (const era of ['tang', 'song', 'qing']) {
  const buffer = Uint8Array.from(readFileSync('src/scene/people/bundles/' + era + '.bin')).buffer
  const models = await unpack(buffer)
  cast.set(era, models)
  test(
    era + ' | decode the published meshes, weights, motion channels and all three index ranges',
    () => {
      assert.deepEqual([...models.keys()].sort(), roles)
      for (const actor of models.values()) {
        const { J, id, lod, H, fing, eyes } = actor
        assert.equal(J.length, 22)
        assert.equal(fing.length, 2)
        assert.equal(eyes.length, 2)
        assert.ok(H > 1.45 && H < 1.91)
        assert.ok(eyes[1][1] > H - 0.135 && eyes[0][0] < 0 && eyes[1][0] > 0)
        const { position, normal, joints, shares, expression, fabric } = lod[0].attributes
        assert.ok(position.count > 16000)
        let eyesMove = 0,
          lipMoves = 0,
          skin = 0
        for (let n = 0; n < position.count; n++) {
          const length = Math.hypot(normal.getX(n), normal.getY(n), normal.getZ(n))
          if (!(length > 0.975 && length < 1.025)) assert.fail(id + ' bad normal ' + n)
          let sum = 0
          for (let i = 0; i < 4; i++) {
            const j = n * 4 + i
            if (joints.array[j] >= 34) assert.fail(id + ' missing joint ' + n)
            sum += shares.array[j]
          }
          if (sum !== 255) assert.fail(id + ' incomplete weights ' + n)
          if (fabric.getX(n) === 0) {
            ++skin
            if (expression.getY(n) < 0) lipMoves++
            if (expression.getX(n) !== 0) eyesMove++
          }
        }
        assert.ok(eyesMove > 40 && lipMoves > 60 && skin > 1000, id + ' face controls')
        let start = 0,
          previous = Infinity
        for (const mesh of lod) {
          const { count } = mesh.drawRange
          assert.equal(mesh.drawRange.start, start)
          assert.equal(count % 3, 0)
          assert.ok(count < previous && count > 1000)
          assert.equal(mesh.attributes.position, position)
          for (let i = start; i < start + count; i++)
            if (mesh.index.array[i] >= position.count) assert.fail(id + ' invalid index ' + i)
          start += count
          previous = count
        }
        assert.equal(start, lod[0].index.count)
      }
    },
  )
}
const pose = { scale: 1, go: 0, ph: 0, v: 0, gait: 1, seed: 0.42, skew: 0, t: 1.2, beat: 0.17 }
test('articulation | no arm stretch or wrist drift across body shapes, steps, speaking and two-handed grips', () => {
  const out = new Float32Array(408)
  for (const actor of cast.get('tang').values()) {
    const { J, id } = actor
    for (let i = 0; i < 13; i++) {
      const u = i / 13
      for (const state of [
        { L: 'hold', R: 'hold', twist: 0.297 * Math.sin(6 * u), lift: 0.012 + 0.056 * u },
        { v: 1.43, go: 1, ph: u, skew: 0.17 },
        { L: 'wave', R: 'wave', beat: u * 6.2 },
        { mount: true, sit: 1.448, L: 'reins', R: 'reins' },
        { L: 'pole', R: 'steer', beat: u * 6.2 },
        { R: 'talk', gest: u },
      ]) {
        out.fill(NaN)
        solve(actor, { ...pose, ...state }, out)
        assert.ok(out.every(Number.isFinite), id)
        for (const i of [7, 8, 11, 12, 14, 15, 18, 19]) {
          const length = at(out, i, J[i]).distanceTo(at(out, i + 1, J[i + 1]))
          assert.ok(Math.abs(length - distance(J[i], J[i + 1])) < 0.00002, id + ' segment ' + i)
        }
        if (state.L === 'hold') {
          const centre = at(out, 22, [0, 0, 0])
          const left = at(out, 9, J[9]),
            right = at(out, 13, J[13])
          assert.ok(left.distanceTo(right) > 0.178 && left.distanceTo(right) < 0.213, id + ' palms')
          assert.ok(
            Math.abs(left.distanceTo(centre) - right.distanceTo(centre)) < 0.0001,
            id + ' shared bowl',
          )
          assert.ok(centre.y > J[3][1] - 0.14 && centre.y < J[4][1])
        }
        if (state.L === 'pole')
          assert.ok(at(out, 9, J[9]).y - at(out, 13, J[13]).y > 0.24, id + ' pole slope')
      }
    }
  }
  assert.ok(stride(1.56) > stride(0.78) && stride(0) > 0)
})

const person = (role, seed = 0.248) => ({ seed, phase: seed * 6, speed: 1.35, role, k: 1 })
const action = (subject, x, z, yaw = 0) => ({
  person: subject,
  x,
  y: 0,
  z,
  yaw,
  k: 1,
  phase: 0,
  task: 'walk',
  d2: x * x + z * z + 1,
})
const ground = { canStep: () => true, height: () => 0 }
test('itineraries | smooth braking and departure, forward progress and pause on a negative and positive clock', () => {
  const plan = errand(person('elder', 0.542), 88, 0.044)
  let last = progress(plan, -80),
    stops = 0
  for (let i = 1; i < 18000; i++) {
    const x = progress(plan, -80 + i / 100)
    if (x.speed === 0) stops++
    const delta = x.metres - last.metres
    assert.ok(delta >= -1e-8 && delta <= 0.01 * plan.speed + 1e-7)
    assert.ok(Math.abs(x.speed - last.speed) < 0.019)
    last = x
  }
  assert.ok(stops > 800)
})

test('street | companions catch up without reversing, meet each other’s eyes, then resume the route', () => {
  const lead = person('shawl', 0.61),
    back = person('elder')
  const a = errand(lead, 160, 0.1, back)
  const b = { ...a, companion: lead, side: -a.side }
  const view = new T.Vector3(0, 1.6, 5)
  const crowd = new Neighbours()
  const stop = a.moving - a.offset
  let old,
    checks = 0
  for (let j = -104; j <= Math.ceil((a.waiting + 3) * 30); j++) {
    const t = stop + j / 30
    const pair = [a, b].map((plan, i) => {
      const path = progress(plan, t)
      const actor = action(
        i ? back : lead,
        plan.side * (1 + 0.37 * path.abreast),
        path.metres - (i ? 0.797 : 0),
      )
      actor.partner = plan.companion
      actor.d2 = 13
      actor.speed = path.speed
      actor.pause = path.watch
      actor.together = path.watch * path.abreast
      return actor
    })
    crowd.resolve(pair, ground, t)
    for (const [i, actor] of pair.entries()) {
      if (old) {
        const delta = actor.z - old[i].z
        assert.ok(delta >= -1e-8 && delta < 0.09, 'gap changed too fast')
        assert.ok(Math.abs(delta * 30 - (actor.speed + old[i].speed) / 2) < 0.017)
      }
      const body = cast.get('tang').get(actor.person.role)
      const pose = movement(actor, body, t, view, false)
      const jointYaw = (j) => Math.atan2(pose.joints[12 * j + 2], pose.joints[12 * j + 10])
      if (j >= 15 && j / 30 < a.waiting - 0.1) {
        const other = pair[1 - i]
        assert.ok(Math.abs(other.z - actor.z) < 0.1)
        assert.ok(Math.abs(pose.stance) < 1.1 && Math.abs(jointYaw(5)) < 1.06)
        const gaze = pose.stance + jointYaw(28)
        const error = Math.atan2(other.x - actor.x, other.z - actor.z) - gaze
        assert.ok(Math.cos(error) > Math.cos(0.193), 'stopped gaze error ' + error + ' at ' + j)
        checks++
      }
      if (j / 30 > a.waiting + 1.9) assert.ok(Math.abs(pose.stance) < 0.01)
    }
    old = pair
  }
  assert.ok(checks > 50)
  assert.ok(old[0].z - old[1].z > 0.78)
})

test('street | only the trailing companion calls out to wait', () => {
  const front = action(person('shawl'), 0.35, -3.9, Math.PI)
  const fellow = action(person('elder'), -0.35, -3.1, Math.PI)
  front.partner = fellow.person
  fellow.partner = front.person
  new Neighbours().resolve([front, fellow], ground, 0)
  const street = new Street('changan')
  street.reset(0)
  const line = street.update(0.32, camera, [front, fellow], false)
  assert.equal(line?.speaker, fellow.person)
  assert.equal(line?.key, 'meet-m')
})

test('street | head-on pedestrians pass on different sides, return to their route, respect blocked ground', () => {
  const crowd = new Neighbours()
  const a = person('porter'),
    b = person('weaver', 0.72)
  let closest = 10,
    prev
  for (let i = 0; i <= 180; i++) {
    const t = i / 30
    const x = action(a, 0, 1.35 * (t - 3)),
      y = action(b, 0, 1.35 * (3 - t), Math.PI)
    crowd.resolve([x, y], ground, t)
    closest = Math.min(closest, Math.hypot(x.x - y.x, x.z - y.z))
    if (prev) assert.ok(Math.hypot(prev.x - x.x, prev.z - x.z) < 0.093)
    prev = x
  }
  assert.ok(closest > 0.77, 'minimum separation ' + closest)
  assert.ok(Math.abs(prev.x) < 0.01)
  const x = action(a, 0, 0)
  crowd.resolve([x, action(b, 0, 0)], { ...ground, canStep: () => false }, 8)
  assert.equal(x.x, 0)
})

test('street | give a passing caravan time to clear the crossing without teleporting', () => {
  const state = { x: 0, z: 0, lost: 0, t: -Infinity }
  let previous,
    near = 10
  for (let i = 0; i < 401; i++) {
    const t = i / 24,
      x = -5 + 1.373 * (t - state.lost)
    const animals = [-4, -8, -12].map((z) => ({ x: 0, z: z + t, yaw: 0, speed: 1, camel: true }))
    detour(state, x, 0, Math.PI / 2, t, animals)
    const px = x + state.x
    for (const a of animals) if (Math.abs(a.z) < 1.75) near = Math.min(near, Math.abs(px))
    if (i > 0) assert.ok(Math.abs(previous - px) < 0.136)
    previous = px
  }
  assert.ok(near > 1.14)
  assert.ok(state.lost > 6)
  assert.ok(previous > 1.9)
})
test('voice bank | positive disjoint spans and 25 Hz envelopes, no animation outside the recording', () => {
  let end = 0
  for (const [name, clip] of Object.entries(lines)) {
    assert.ok(clip.words.length > 2)
    assert.ok(clip.duration > 0.38 && clip.start > end)
    end = clip.start + clip.duration
    assert.ok(Math.abs(clip.mouth.length - 25 * clip.duration) < 1.01, name)
    assert.ok(/^[0-9a-f]+$/.test(clip.mouth))
    assert.equal(mouth(clip, -0.01), 0)
    assert.equal(mouth(clip, clip.duration), 0)
    const levels = [...clip.mouth].map((_, i) => mouth(clip, i / 25))
    assert.ok(Math.max(...levels) > 0.25 && Math.max(...levels) <= 1, name)
  }
})
test('speech | aligned Han syllables, bilabial closure and distinct spread and rounded vowels', () => {
  const timings = JSON.parse(readFileSync('scripts/cast/syllables.json'))
  const source = JSON.parse(readFileSync('scripts/cast/lines.json'))
  const ids = Object.entries(source).flatMap(([name, [text, casts]]) =>
    Array.from(casts, (voice) => {
      const key = name + '-' + voice
      assert.equal(lines[key].words, text)
      return key
    }),
  )
  assert.deepEqual(Object.keys(timings).sort(), ids.sort())
  assert.deepEqual(Object.keys(lines).sort(), ids.sort())
  for (const [name, clip] of Object.entries(lines)) {
    assert.equal(clip.articulation.length, 3 * (Math.ceil(clip.duration * 50) + 1))
    assert.ok(/^[0-9a-f]+$/.test(clip.articulation))
    assert.equal(
      timings[name].map(([c]) => c).join(''),
      clip.words.replace(/[^\p{Script=Han}]/gu, ''),
    )
    let until = 0
    for (const [char, py, a, b] of timings[name]) {
      assert.ok(a >= until && b > a && b <= Math.ceil(clip.duration * 1000), name + ' ' + char)
      assert.match(py, /^[a-z]+$/)
      until = b
    }
    for (const t of [-0.2, 0, clip.duration])
      assert.deepEqual(articulate(clip, t), { mouth: 0, round: 0, seal: 0 })
    for (let ms = 0; ms < clip.duration * 1000; ms += 9) {
      const { mouth: y, round, seal } = articulate(clip, ms / 1000)
      assert.ok(y >= 0 && y <= 1 && round >= -1 && round <= 1 && seal >= 0 && seal <= 1)
      if (seal > 0.91) assert.ok(y < 0.17)
    }
  }
  const pair = lines['potAsk-f']
  assert.ok(articulate(pair, 1.44).seal > 0.85)
  assert.ok(articulate(pair, 1.84).round < -0.51)
  assert.ok(articulate(lines['potAnswer-m'], 2.32).round > 0.55)
})
function exchange() {
  const customer = person('shawl'),
    seller = person('elder', 0.92)
  const a = { ...action(customer, -0.47, -2.52), task: 'inspect', trade: 2, partner: seller }
  const b = { ...action(seller, 0.73, -3.04), task: 'sell', trade: 2, partner: customer }
  return [
    { ...a, focus: b },
    { ...b, focus: a },
  ]
}
const camera = new T.PerspectiveCamera(46, 16 / 9, 0.1, 500)
camera.position.y = 1.641
camera.updateMatrixWorld()
test('interaction | visible pair, one voice at a time, pan, lip motion, cooldown and cuts', () => {
  const street = new Street('changan')
  const [a, b] = exchange()
  const scene = [a, b]
  street.reset(0, 7.4)
  const events = new Set()
  const at = []
  let maxYaw = 0,
    prev,
    peak = 0
  for (let i = 0; i < 444; i++) {
    const t = i / 60,
      line = street.update(t, camera, scene, false)
    const pose = movement(a, cast.get('tang').get('shawl'), t, camera.position, false, line)
    const yaw = Math.atan2(pose.joints[62], pose.joints[70])
    if (i) maxYaw = Math.max(maxYaw, Math.abs(prev - yaw))
    prev = yaw
    if (!line) continue
    if (!events.has(line.id)) {
      events.add(line.id)
      at.push(t)
    }
    assert.ok(line.age >= 0 && line.age <= line.voice.duration)
    peak = Math.max(peak, line.mouth)
    if (line.key === 'potAsk-f') {
      assert.ok(line.left < 0 && line.speaker === a.person && line.listener === b.person)
    } else {
      assert.equal(line.key, 'potAnswer-m')
      assert.ok(line.left > 0 && line.speaker === b.person && line.listener === a.person)
    }
  }
  assert.equal(events.size, 2)
  assert.ok(Math.abs(at[1] - at[0] - lines['potAsk-f'].duration - 0.292) < 0.021)
  assert.ok(peak > 0.52 && maxYaw < 0.14)
  street.reset(4, 1.31)
  for (let i = 0; i < 31; i++)
    assert.equal(street.update(4 + i / 24, camera, [a], false), undefined)
  street.reset(8)
  for (let i = 0; i < 3; i++) street.update(8 + i / 4, camera, scene, false)
  assert.ok(street.speaking)
  assert.equal(street.update(8.55, camera, [], false), undefined)
  assert.equal(street.update(1, camera, scene, false), undefined)
})
test('interaction | same-side customers can see each other with planted feet and a limited neck turn', () => {
  const [a, b] = exchange()
  a.x = 0
  a.z = -2.5
  b.x = 0.28
  b.z = -4.04
  b.task = 'browse'
  a.focus = b
  b.focus = a
  for (const [actor, other, home] of [
    [a, b, 1.06],
    [b, a, 1.67],
  ]) {
    actor.yaw = stallYaw({ ...actor, a: home }, other)
    actor.eyeHeight = cast.get('tang').get(actor.person.role).eyes[0][1]
  }
  const street = new Street('changan')
  street.reset(0, 7.4)
  let checks = 0
  for (let i = 0; i < 24 * 7; i++) {
    const t = i / 24
    const line = street.update(t, camera, [a, b], false)
    for (const [actor, other] of [
      [a, b],
      [b, a],
    ]) {
      const rig = cast.get('tang').get(actor.person.role)
      const { joints } = movement(actor, rig, t, camera.position, false, line)
      const jointYaw = (j) => Math.atan2(joints[12 * j + 2], joints[12 * j + 10])
      assert.ok(Math.abs(jointYaw(5)) < 1.1)
      if (!line || line.progress < 0.26 || line.progress > 0.73) continue
      const target = Math.atan2(other.x - actor.x, other.z - actor.z)
      const err = target - (actor.yaw + jointYaw(28))
      assert.ok(Math.cos(err) > Math.cos(0.169), 'gaze error exceeds 10 degrees')
      checks++
    }
  }
  assert.ok(checks > 100)
})

test('interaction | avoid an identical line for the same stall even when it remains in view', () => {
  const street = new Street('changan')
  const [a, b] = exchange()
  const starts = []
  let prior
  for (let i = 0; i < 24 * 60; i++) {
    const t = i / 24,
      line = street.update(t, camera, [a, b], false)
    if (line && line.id !== prior) {
      if (line.key === 'potAsk-f') starts.push(t)
      prior = line.id
    }
  }
  assert.equal(starts.length, 2)
  assert.ok(starts[1] - starts[0] >= 33)
})
test('street | landmark directions stay near the relevant place after data edits', () => {
  const choice = (city, id, d) => {
    const at = action(person('porter'), 0, -4)
    const scene = new Street(city, [{ id, at: [d, -4] }])
    scene.reset(0)
    return scene.update(0.3, camera, [at], false)?.key
  }
  assert.equal(choice('changan', 'xishi', 424), 'headToMarket-m')
  assert.equal(choice('changan', 'xishi', 12), undefined)
  assert.equal(choice('changan', 'xishi', 3030), undefined)
  assert.equal(choice('changan', 'dongshi', 414), undefined)
  assert.equal(choice('bianjing', 'hongqiao', 7), 'bridge-m')
  assert.equal(choice('bianjing', 'hongqiao', 288), undefined)
  assert.equal(choice('linan', 'sudi', 16), 'linan-m')
  assert.equal(choice('linan', 'sudi', 389), undefined)
})
test('street | a voice needs a plausible speaker, activity and location', () => {
  const pick = (task, role, city, extra = {}) => {
    const w = { ...action(person(role), 0, -3), task, ...extra }
    const street = new Street(city)
    street.reset(0)
    return street.update(0.3, camera, [w], false)?.key
  }
  assert.equal(pick('walk', 'porter', 'changan', { convoy: true }), 'convoy-m')
  assert.equal(pick('row', 'boatman', 'linan'), 'lake-m')
  assert.equal(pick('row', 'boatman', 'bianjing'), 'river-m')
  assert.equal(pick('stand', 'guard', 'beijing'), 'watch-m')
  assert.equal(pick('walk', 'shawl', 'linan', { z: 3 }), undefined)
  assert.equal(pick('inspect', 'shawl', 'changan'), undefined)
})
