import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { createServer } from 'vite'
import { load } from '../scripts/store.mjs'

// These tests drive the real scheduler against a small fake Web Audio graph.
// The fake records every node connection and AudioParam automation event so we
// can assert timing, release, limiting, ducking and regional crossfades.

const vite = await createServer({
  configFile: false,
  logLevel: 'error',
  appType: 'custom',
  optimizeDeps: { noDiscovery: true, include: [] },
  server: { middlewareMode: true, hmr: false, ws: false, watch: null },
})
after(() => vite.close())

const { Soundscape } = await vite.ssrLoadModule('/src/scene/audio/engine.ts')
const regions = await vite.ssrLoadModule('/src/scene/audio/regions.ts')
const prefsModule = await vite.ssrLoadModule('/src/scene/audio/preferences.ts')
const { Voices } = await vite.ssrLoadModule('/src/scene/people/voices.ts')
const { Ground } = await vite.ssrLoadModule('/src/scene/plan.ts')
const cities = load()
const cityById = (id) => cities.find((c) => c.id === id)

const flush = async (n = 6) => {
  for (let i = 0; i < n; i++) await new Promise((resolve) => setImmediate(resolve))
}

class FakeParam {
  constructor(value = 0, name = '') {
    this.value = value
    this.name = name
    this.events = []
  }
  setValueAtTime(value, time) {
    this.value = value
    this.events.push({ type: 'set', value, time })
    return this
  }
  linearRampToValueAtTime(value, time) {
    this.value = value
    this.events.push({ type: 'linear', value, time })
    return this
  }
  exponentialRampToValueAtTime(value, time) {
    this.value = value
    this.events.push({ type: 'exp', value, time })
    return this
  }
  setTargetAtTime(value, time, constant) {
    this.value = value
    this.events.push({ type: 'target', value, time, constant })
    return this
  }
  cancelScheduledValues(time) {
    this.events.push({ type: 'cancel', time })
    return this
  }
}

class FakeNode {
  constructor(context, kind) {
    this.context = context
    this.kind = kind
    this.outputs = new Set()
    this.disconnects = 0
    context.nodes.push(this)
  }
  connect(destination) {
    this.outputs.add(destination)
    this.context.connections.push([this, destination])
    return destination
  }
  disconnect(destination) {
    this.disconnects++
    if (destination) this.outputs.delete(destination)
    else this.outputs.clear()
  }
}

class FakeGain extends FakeNode {
  constructor(context, value = 1) {
    super(context, 'gain')
    this.gain = new FakeParam(value, 'gain')
  }
}

class FakePanner extends FakeNode {
  constructor(context) {
    super(context, 'panner')
    this.pan = new FakeParam(0, 'pan')
  }
}

class FakeCompressor extends FakeNode {
  constructor(context) {
    super(context, 'compressor')
    this.threshold = new FakeParam(-24, 'threshold')
    this.knee = new FakeParam(30, 'knee')
    this.ratio = new FakeParam(12, 'ratio')
    this.attack = new FakeParam(0.003, 'attack')
    this.release = new FakeParam(0.25, 'release')
  }
}

class FakeMediaSource extends FakeNode {
  constructor(context, mediaElement) {
    super(context, 'media-source')
    this.mediaElement = mediaElement
  }
}

class FakeBufferSource extends FakeNode {
  constructor(context) {
    super(context, 'buffer-source')
    this.buffer = null
    this.playbackRate = new FakeParam(1, 'playbackRate')
    this.startCalls = []
    this.stopCalls = []
    this.onended = null
  }
  start(when = 0, offset = 0, duration) {
    this.startCalls.push({ when, offset, duration })
    this.context.startedSources.push(this)
  }
  stop(when = 0) {
    this.stopCalls.push(when)
  }
}

class FakeAudioContext {
  constructor() {
    this.currentTime = 0
    this.state = 'suspended'
    this.sampleRate = 44100
    this.nodes = []
    this.connections = []
    this.mediaSources = []
    this.startedSources = []
    this.resumes = 0
    this.suspends = 0
    this.closes = 0
    this.destination = new FakeNode(this, 'destination')
  }
  createGain() {
    return new FakeGain(this)
  }
  createStereoPanner() {
    return new FakePanner(this)
  }
  createDynamicsCompressor() {
    return new FakeCompressor(this)
  }
  createMediaElementSource(element) {
    const node = new FakeMediaSource(this, element)
    this.mediaSources.push(node)
    return node
  }
  createBufferSource() {
    return new FakeBufferSource(this)
  }
  decodeAudioData(data) {
    this.decodes = (this.decodes || 0) + 1
    return Promise.resolve({ duration: 2, sampleRate: 24000, length: 48000, data })
  }
  resume() {
    this.resumes++
    this.state = 'running'
    return Promise.resolve()
  }
  suspend() {
    this.suspends++
    this.state = 'suspended'
    return Promise.resolve()
  }
  close() {
    this.closes++
    this.state = 'closed'
    return Promise.resolve()
  }
}

class FakeMedia {
  constructor(src) {
    this.src = src
    this.preload = 'auto'
    this.loop = false
    this.paused = true
    this.ended = false
    this.currentTime = 0
    this.plays = 0
    this.pauses = 0
    this.listeners = new Map()
    this.playError = null
    this.errorOnPlay = false
  }
  play() {
    this.plays++
    this.ended = false
    if (this.errorOnPlay) {
      queueMicrotask(() => this.dispatch('error'))
      return Promise.resolve()
    }
    if (this.playError) {
      this.paused = true
      const error = this.playError
      this.playError = null
      return Promise.reject(error)
    }
    this.paused = false
    return Promise.resolve()
  }
  pause() {
    this.pauses++
    this.paused = true
  }
  finish() {
    this.ended = true
    this.paused = true
    this.dispatch('ended')
  }
  addEventListener(type, fn) {
    if (!this.listeners.has(type)) this.listeners.set(type, new Set())
    this.listeners.get(type).add(fn)
  }
  removeEventListener(type, fn) {
    this.listeners.get(type)?.delete(fn)
  }
  dispatch(type, event = {}) {
    for (const fn of [...(this.listeners.get(type) || [])]) fn(event)
  }
}

function fakeMediaFactory(options = {}) {
  const made = []
  const factory = (src) => {
    const media = new FakeMedia(src)
    if (options.failPlay?.(src)) media.playError = new Error('media failed: ' + src)
    if (options.blockOnce?.(src))
      media.playError = Object.assign(new Error('autoplay blocked'), { name: 'NotAllowedError' })
    if (options.errorOnPlay?.(src)) media.errorOnPlay = true
    made.push(media)
    return media
  }
  factory.made = made
  return factory
}

function fakeStorage(initial = {}) {
  const data = new Map(Object.entries(initial))
  return {
    data,
    getItem(key) {
      return data.has(key) ? data.get(key) : null
    },
    setItem(key, value) {
      data.set(key, String(value))
    },
  }
}

function fakeFetch(handler) {
  const calls = []
  const fn = async (url, init) => {
    calls.push({ url: String(url), init })
    return handler(String(url), init)
  }
  fn.calls = calls
  return fn
}

function makeEngine(overrides = {}) {
  const ctx = overrides.ctx || new FakeAudioContext()
  const media = overrides.media || fakeMediaFactory()
  const storage = overrides.storage || fakeStorage()
  const fetchImpl =
    overrides.fetch ||
    fakeFetch(async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(32) }))
  const errors = []
  const snapshots = []
  const engine = new Soundscape({
    createContext: overrides.createContext || (() => ctx),
    media,
    storage,
    fetch: fetchImpl,
    baseUrl: 'https://example.test/app/',
    onError: (layer, error) => errors.push({ layer, error }),
  })
  engine.onChange = (snap) => snapshots.push(snap)
  return { engine, ctx, media, storage, fetchImpl, errors, snapshots }
}

function pathFromMedia(ctx, file) {
  const source = ctx.mediaSources.find((node) => node.mediaElement.src.endsWith(file))
  assert.ok(source, 'missing media source for ' + file)
  const path = [source]
  let node = source
  const seen = new Set()
  while (node.outputs.size && !seen.has(node)) {
    seen.add(node)
    node = [...node.outputs][0]
    path.push(node)
  }
  return path
}

function lastTarget(node) {
  const events = node.gain.events.filter(
    (event) => event.type === 'target' || event.type === 'linear',
  )
  return events.at(-1)
}

const frame = (overrides = {}) => ({
  x: 0,
  z: 2500,
  height: 2.5,
  night: 0,
  speed: 0,
  riding: false,
  paused: false,
  hidden: false,
  ...overrides,
})

// --- preferences -----------------------------------------------------------

test('preferences | defaults, clamping, persistence and corrupt storage fallback', () => {
  const storage = fakeStorage()
  assert.deepEqual(prefsModule.loadPreferences(storage), prefsModule.DEFAULT_PREFERENCES)
  assert.equal(prefsModule.DEFAULT_PREFERENCES.master, false)
  assert.equal(prefsModule.DEFAULT_PREFERENCES.music, true)
  assert.equal(prefsModule.DEFAULT_PREFERENCES.ambient, true)
  assert.equal(prefsModule.DEFAULT_PREFERENCES.voice, true)
  assert.ok(
    prefsModule.DEFAULT_PREFERENCES.musicVolume > 0 &&
      prefsModule.DEFAULT_PREFERENCES.musicVolume < 1,
  )

  const clean = prefsModule.sanitizePreferences({
    master: true,
    music: false,
    ambient: 'yes',
    voice: 0,
    musicVolume: 4,
    ambientVolume: -2,
    voiceVolume: 'loud',
  })
  assert.equal(clean.master, true)
  assert.equal(clean.music, false)
  assert.equal(clean.ambient, true)
  assert.equal(clean.voice, true)
  assert.equal(clean.musicVolume, 1)
  assert.equal(clean.ambientVolume, 0)
  assert.equal(clean.voiceVolume, prefsModule.DEFAULT_PREFERENCES.voiceVolume)

  assert.equal(prefsModule.savePreferences(storage, clean), true)
  assert.equal(storage.data.has(prefsModule.STORAGE_KEY), true)
  assert.deepEqual(prefsModule.loadPreferences(storage), clean)

  storage.setItem(prefsModule.STORAGE_KEY, '{broken json')
  assert.deepEqual(prefsModule.loadPreferences(storage), prefsModule.DEFAULT_PREFERENCES)
  const throwing = {
    getItem() {
      throw Error('blocked')
    },
    setItem() {
      throw Error('blocked')
    },
  }
  assert.deepEqual(prefsModule.loadPreferences(throwing), prefsModule.DEFAULT_PREFERENCES)
  assert.equal(prefsModule.savePreferences(throwing, clean), false)
})

// --- region model ----------------------------------------------------------

test('regions | market, main street, shaded greenery and water follow real city plans', () => {
  const changan = new Ground(cityById('changan'))
  const westMarket = regions.sampleRegions(changan, -2955, 844, 0)
  assert.ok(westMarket.market > 0.6, 'west market ' + JSON.stringify(westMarket))
  const avenue = regions.sampleRegions(changan, 0, 2500, 0)
  assert.ok(avenue.street > 0.75, 'zhuque avenue ' + JSON.stringify(avenue))
  assert.ok(avenue.market < 0.05 && avenue.water < 0.05 && avenue.woods < 0.2)
  const taiye = regions.sampleRegions(changan, 2115, -4654, 0)
  assert.ok(taiye.water > 0.85, 'taiye water ' + JSON.stringify(taiye))
  const quiet = regions.sampleRegions(
    { segments: [], streams: [], ponds: [], plan: { zones: [], lakes: [] } },
    0,
    0,
    0,
  )
  assert.equal(quiet.market, 0)
  assert.equal(quiet.water, 0)
  assert.equal(quiet.woods, 0)
  assert.equal(quiet.night, 0)
  assert.ok(quiet.street > 0 && quiet.street < 0.2, 'open ward is quiet wind ' + quiet.street)
  const nearWater = regions.sampleRegions(changan, -200, 1640, 0)
  assert.ok(nearWater.water > 0.6, 'near river ' + JSON.stringify(nearWater))

  const linan = new Ground(cityById('linan'))
  const sudi = regions.sampleRegions(linan, -279, -24, 0)
  assert.ok(sudi.water > 0.7, 'sudi water ' + JSON.stringify(sudi))
  assert.ok(sudi.woods > 0.25, 'causeway trees ' + JSON.stringify(sudi))

  const bianjing = new Ground(cityById('bianjing'))
  const bazaar = regions.sampleRegions(bianjing, -280, -10, 0)
  assert.ok(bazaar.market > 0.6, 'bianjing bazaar ' + JSON.stringify(bazaar))

  const beijing = new Ground(cityById('beijing'))
  const garden = regions.sampleRegions(beijing, 100, 50, 0)
  assert.ok(garden.woods > 0.6, 'beijing garden ' + JSON.stringify(garden))
})

test('regions | height attenuates prioritized layers, twilight selects one score and hooves scale with speed', () => {
  assert.equal(regions.groundAttenuation(0), 1)
  assert.ok(regions.groundAttenuation(2.5) > 0.94)
  assert.ok(regions.groundAttenuation(60) < 0.45)
  assert.ok(regions.groundAttenuation(300) < 0.08)
  for (let h = 0; h < 400; h += 17)
    assert.ok(regions.groundAttenuation(h) > regions.groundAttenuation(h + 17))

  const raw = { market: 1, street: 0.8, woods: 0.6, water: 1, night: 0.4 }
  const low = regions.ambientTargets(raw, 2)
  const high = regions.ambientTargets(raw, 180)
  for (const key of ['market', 'street', 'woods', 'water', 'night']) {
    if (low[key]) assert.ok(low[key] > high[key] * 3, key + ' should fall with camera height')
  }

  const day = regions.musicTargets(0)
  const dusk = regions.musicTargets(0.5)
  const night = regions.musicTargets(1)
  assert.ok(Math.abs(day.day - 1) < 1e-9 && day.night === 0)
  assert.ok(night.day === 0 && Math.abs(night.night - 1) < 1e-9)
  assert.deepEqual(dusk, { day: 1, night: 0 })
  assert.deepEqual(regions.musicTargets(0.59, 'day'), day)
  assert.deepEqual(regions.musicTargets(0.61, 'day'), night)
  assert.deepEqual(regions.musicTargets(0.41, 'night'), night)
  assert.deepEqual(regions.musicTargets(0.39, 'night'), day)
  for (let n = 0; n <= 1; n += 0.01) {
    const score = regions.musicTargets(n)
    assert.equal(score.day * score.night, 0, 'independent songs must never share a steady target')
  }

  const nightRegion = regions.sampleRegions(new Ground(cityById('beijing')), 100, 50, 1)
  const dayRegion = regions.sampleRegions(new Ground(cityById('beijing')), 100, 50, 0)
  assert.ok(nightRegion.woods < dayRegion.woods)
  assert.ok(nightRegion.night > 0.3)
  assert.equal(dayRegion.night, 0)

  assert.equal(regions.hoofCadence(0), 0)
  assert.equal(regions.hoofCadence(0.1), 0)
  assert.ok(regions.hoofCadence(6.17) > 1.8 && regions.hoofCadence(6.17) < 2.5)
  assert.ok(regions.hoofCadence(14.1) > regions.hoofCadence(6.17))
  assert.ok(regions.hoofCadence(40) <= 3.6)
  assert.equal(regions.hoofGain(0), 0)
  assert.ok(regions.hoofGain(12) > regions.hoofGain(3))
  assert.ok(regions.hoofGain(40) <= 0.85)
  assert.ok(regions.DUCK_LEVEL > 0.2 && regions.DUCK_LEVEL < 0.6)
  assert.ok(regions.DUCK_ATTACK > 0 && regions.DUCK_ATTACK < 0.4)
  assert.ok(regions.DUCK_RELEASE > 0.5)
})

// --- soundscape graph and scheduling ---------------------------------------

test('engine | silent startup creates no context, media or fetches; unlock shares one context', async () => {
  const { engine, ctx, media, fetchImpl } = makeEngine()
  engine.setCity(cityById('changan'), new Ground(cityById('changan')))
  engine.update(frame({ x: 0, z: 2500 }))
  engine.setHidden(false)
  engine.setFocused(true)
  await flush()
  assert.equal(ctx.nodes.filter((node) => node.kind !== 'destination').length, 0)
  assert.equal(media.made.length, 0)
  assert.equal(fetchImpl.calls.length, 0)
  assert.equal(engine.snapshot().unlocked, false)
  assert.equal(engine.snapshot().master, false)

  engine.setMaster(true)
  assert.equal(engine.snapshot().master, true)
  assert.equal(engine.snapshot().unlocked, true)
  assert.equal(engine.snapshot().layers.street > 0, true)
  assert.equal(
    media.made.every((m) => m.src.startsWith('https://example.test/app/audio/')),
    true,
  )
  assert.ok(media.made.some((m) => m.src.endsWith('bgm-day.mp3')))
  assert.ok(media.made.every((m) => m.loop === !m.src.includes('bgm-') && m.preload === 'none'))
  const contextCount = ctx.nodes.length
  engine.setMaster(false)
  engine.setMaster(true)
  engine.setMaster(false)
  engine.setMaster(true)
  await flush()
  assert.ok(ctx.nodes.length > 0)
  assert.equal(ctx.resumes >= 1, true)
  assert.equal(media.made.length, new Set(media.made.map((m) => m.src)).size, 'no duplicate media')
  assert.ok(contextCount > 0)
  // Calling unlock again never creates another AudioContext.
  const before = ctx.resumes
  await engine.unlock()
  assert.ok(ctx.resumes >= before)
})

test('engine | a saved master preference never autoplays before an explicit gesture', async () => {
  const storage = fakeStorage({
    [prefsModule.STORAGE_KEY]: JSON.stringify({
      ...prefsModule.DEFAULT_PREFERENCES,
      master: true,
      musicVolume: 0.3,
    }),
  })
  const { engine, ctx, media } = makeEngine({ storage })
  assert.equal(engine.snapshot().master, false)
  assert.equal(engine.snapshot().musicVolume, 0.3)
  engine.setCity(cityById('changan'), new Ground(cityById('changan')))
  engine.update(frame())
  await flush()
  assert.equal(ctx.nodes.filter((node) => node.kind !== 'destination').length, 0)
  assert.equal(media.made.length, 0)
  assert.equal(engine.snapshot().unlocked, false)
  engine.setMaster(true)
  await flush()
  assert.equal(engine.snapshot().master, true)
  assert.equal(engine.snapshot().unlocked, true)
  assert.ok(media.made.some((m) => m.src.endsWith('bgm-day.mp3')))
})

test('engine | master, independent layers and volumes drive the graph and persist', async () => {
  const { engine, ctx, media, storage } = makeEngine()
  const ground = new Ground(cityById('changan'))
  engine.setCity(cityById('changan'), ground)
  engine.update(frame({ x: -2955, z: 844 }))
  engine.setMaster(true)
  await flush()
  assert.ok(media.made.some((m) => m.src.endsWith('amb-market.mp3')))
  assert.ok(media.made.some((m) => m.src.endsWith('bgm-day.mp3')))

  engine.setVolume('music', 0.3)
  engine.setVolume('ambient', 0.42)
  engine.setVolume('voice', 0.77)
  await flush()
  const saved = prefsModule.loadPreferences(storage)
  assert.equal(saved.musicVolume, 0.3)
  assert.equal(saved.ambientVolume, 0.42)
  assert.equal(saved.voiceVolume, 0.77)
  const allTargets = ctx.nodes
    .filter((node) => node.kind === 'gain')
    .flatMap((node) =>
      node.gain.events.filter((event) => event.type === 'target').map((e) => e.value),
    )
  assert.ok(allTargets.some((v) => Math.abs(v - 0.3) < 1e-6))
  assert.ok(allTargets.some((v) => Math.abs(v - 0.42) < 1e-6))
  assert.ok(allTargets.some((v) => Math.abs(v - 0.77) < 1e-6))

  engine.setLayer('music', false)
  await flush()
  assert.equal(engine.snapshot().music, false)
  assert.equal(prefsModule.loadPreferences(storage).music, false)
  const dayMedia = media.made.find((m) => m.src.endsWith('bgm-day.mp3'))
  assert.ok(dayMedia.pauses >= 1)
  engine.setLayer('music', true)
  await flush()
  assert.ok(dayMedia.plays >= 2)

  engine.setLayer('ambient', false)
  await flush()
  const marketMedia = media.made.find((m) => m.src.endsWith('amb-market.mp3'))
  assert.ok(marketMedia.pauses >= 1)
  engine.setLayer('ambient', true)
  await flush()
  assert.ok(marketMedia.plays >= 2)

  engine.setMaster(false)
  await flush()
  assert.equal(prefsModule.loadPreferences(storage).master, false)
  assert.ok(ctx.suspends >= 1)
  assert.ok(media.made.every((m) => m.paused))
})

test('engine | limiter sits before destination and bounds the master bus', async () => {
  const { engine, ctx } = makeEngine()
  engine.setCity(cityById('changan'), new Ground(cityById('changan')))
  engine.update(frame())
  engine.setMaster(true)
  await flush()
  const compressors = ctx.nodes.filter((node) => node.kind === 'compressor')
  assert.equal(compressors.length, 1)
  const limiter = compressors[0]
  assert.ok(limiter.threshold.value <= -6)
  assert.ok(limiter.ratio.value >= 4)
  assert.ok(limiter.attack.value > 0 && limiter.attack.value < 0.02)
  assert.ok(limiter.release.value > 0.05 && limiter.release.value < 1)
  assert.ok([...limiter.outputs].includes(ctx.destination), 'limiter feeds destination')
  const master = ctx.connections.find(([from, to]) => to === limiter && from.kind === 'gain')?.[0]
  assert.ok(master, 'gain stage before limiter')
  const values = master.gain.events.map((event) => event.value)
  assert.ok(values.some((v) => Math.abs(v - 1) < 1e-6))
  assert.ok(values.every((v) => v >= 0 && v <= 1))
  engine.setMaster(false)
  await flush()
  assert.ok(master.gain.events.some((event) => event.type === 'target' && event.value === 0))
})

test('engine | region media load lazily, fade sequentially, pause when silent and reuse elements', async () => {
  const { engine, ctx, media, fetchImpl } = makeEngine()
  const ground = new Ground(cityById('changan'))
  engine.setCity(cityById('changan'), ground)
  engine.update(frame({ x: 500, z: 3000 }))
  engine.setMaster(true)
  await flush()
  assert.equal(fetchImpl.calls.length, 0, 'media streams lazily through elements, no eager fetch')
  assert.ok(media.made.some((m) => m.src.endsWith('bgm-day.mp3')))
  assert.ok(media.made.some((m) => m.src.endsWith('amb-street.mp3')))
  assert.ok(!media.made.some((m) => m.src.endsWith('amb-market.mp3')))
  assert.ok(!media.made.some((m) => m.src.endsWith('amb-water.mp3')))

  engine.update(frame({ x: -2955, z: 844 }))
  await flush()
  assert.ok(media.made.some((m) => m.src.endsWith('amb-market.mp3')))
  const market = media.made.find((m) => m.src.endsWith('amb-market.mp3'))
  assert.ok(market.plays >= 1 && !market.paused)
  const marketPath = pathFromMedia(ctx, 'amb-market.mp3')
  const layerGain = marketPath[1]
  assert.equal(layerGain.kind, 'gain')
  const enter = lastTarget(layerGain)
  assert.ok(enter.value > 0.5)
  assert.equal(enter.type, 'linear')
  assert.equal(enter.time, ctx.currentTime + 1.8, 'region enter has a finite gentle fade')

  // Moving away fades the layer to zero, then pauses before a new detail starts.
  engine.update(frame({ x: 500, z: 3000 }))
  await flush()
  const leave = lastTarget(layerGain)
  assert.ok(leave.value < 0.02)
  assert.equal(leave.type, 'linear')
  assert.equal(leave.time, ctx.currentTime + 1.2)
  for (let i = 0; i < 10; i++) {
    ctx.currentTime += 0.5
    engine.update(frame({ x: 500, z: 3000 }))
  }
  await flush()
  assert.ok(market.paused, 'silent layer is paused after its fade')

  // Returning reuses the same element instead of creating another.
  const count = media.made.length
  engine.update(frame({ x: -2955, z: 844 }))
  await flush()
  assert.equal(media.made.length, count)
  assert.ok(market.plays >= 2 && !market.paused)
  // Water is only created close to water.
  assert.ok(!media.made.some((m) => m.src.endsWith('amb-water.mp3')))
  engine.update(frame({ x: 2115, z: -4654 }))
  assert.ok(!media.made.some((m) => m.src.endsWith('amb-water.mp3')), 'outgoing market fades first')
  ctx.currentTime += 1.2
  engine.update(frame({ x: 2115, z: -4654 }))
  await flush()
  assert.ok(market.paused)
  assert.ok(media.made.some((m) => m.src.endsWith('amb-water.mp3')))
})

test('engine | camera height attenuates ambient layers while music stays level', async () => {
  const { engine, ctx } = makeEngine()
  engine.setCity(cityById('changan'), new Ground(cityById('changan')))
  engine.update(frame({ x: -2955, z: 844, height: 2 }))
  engine.setMaster(true)
  await flush()
  const marketGain = pathFromMedia(ctx, 'amb-market.mp3')[1]
  const lowTarget = lastTarget(marketGain).value
  assert.ok(lowTarget > 0.5)
  const musicGain = pathFromMedia(ctx, 'bgm-day.mp3')[1]
  const lowMusic = lastTarget(musicGain).value
  engine.update(frame({ x: -2955, z: 844, height: 180 }))
  await flush()
  const highTarget = lastTarget(marketGain).value
  assert.ok(highTarget < lowTarget * 0.35, 'ground ambience falls at altitude')
  const highMusic = lastTarget(musicGain).value
  assert.ok(Math.abs(highMusic - lowMusic) < 0.03, 'music does not lose level with altitude')
})

test('mix | single BGM fades out completely before the other starts, with twilight hysteresis', async () => {
  const { engine, ctx, media } = makeEngine()
  engine.update(frame())
  engine.setMaster(true)
  await flush()
  const day = media.made.find((m) => m.src.endsWith('bgm-day.mp3'))
  const dayGain = pathFromMedia(ctx, 'bgm-day.mp3')[1]
  assert.deepEqual(dayGain.gain.events.at(-1), { type: 'linear', value: 1, time: 0.9 })
  ctx.currentTime = 2
  engine.update(frame({ night: 0.5 }))
  assert.equal(media.made.filter((m) => m.src.includes('bgm-')).length, 1)
  engine.update(frame({ night: 1 }))
  assert.deepEqual(dayGain.gain.events.at(-1), { type: 'linear', value: 0, time: 2.65 })
  ctx.currentTime = 2.64
  engine.update(frame({ night: 1 }))
  assert.ok(!day.paused)
  assert.ok(!media.made.some((m) => m.src.endsWith('bgm-night.mp3')))
  ctx.currentTime = 2.65
  engine.update(frame({ night: 1 }))
  await flush()
  assert.ok(day.paused)
  const night = media.made.find((m) => m.src.endsWith('bgm-night.mp3'))
  assert.ok(night && !night.paused)
  const nightGain = pathFromMedia(ctx, 'bgm-night.mp3')[1]
  assert.deepEqual(nightGain.gain.events.at(-1), { type: 'linear', value: 1, time: 3.55 })
  for (const n of [0.59, 0.5, 0.41, 0.55]) {
    ctx.currentTime += 2
    engine.update(frame({ night: n }))
    assert.ok(day.paused && !night.paused, 'twilight retains the selected night song')
  }
  assert.equal(media.made.filter((m) => m.src.includes('bgm-') && !m.paused).length, 1)
})

test('mix | fresh twilight startup has only one BGM and repeated switches reuse sources', async () => {
  const { engine, ctx, media } = makeEngine()
  engine.update(frame({ night: 0.5 }))
  engine.setMaster(true)
  await flush()
  assert.equal(media.made.filter((m) => m.src.includes('bgm-')).length, 1)
  for (let i = 0; i < 20; i++) {
    ctx.currentTime += 0.2
    engine.update(frame({ night: i % 2 }))
    await flush()
    assert.ok(media.made.filter((m) => m.src.includes('bgm-') && !m.paused).length <= 1)
  }
  ctx.currentTime += 2
  engine.update(frame({ night: 1 }))
  await flush()
  assert.equal(media.made.length, new Set(media.made.map((m) => m.src)).size)
  assert.equal(ctx.mediaSources.length, media.made.length)
})

test('mix | slow BGM loading starts its fade only after play resolves; stale plays cannot overlap on resume', async () => {
  const factory = fakeMediaFactory()
  let resolveDay
  const { engine, ctx, errors } = makeEngine({
    media: (src) => {
      const el = factory(src)
      if (src.endsWith('bgm-day.mp3'))
        el.play = function () {
          this.plays++
          this.paused = false
          return new Promise((resolve) => {
            resolveDay = resolve
          })
        }
      return el
    },
  })
  engine.update(frame())
  engine.setMaster(true)
  ctx.currentTime = 8
  engine.update(frame())
  const dayGain = pathFromMedia(ctx, 'bgm-day.mp3')[1]
  assert.equal(dayGain.gain.events.filter((e) => e.type === 'linear' && e.value > 0).length, 0)
  resolveDay()
  await flush()
  assert.deepEqual(dayGain.gain.events.at(-1), { type: 'linear', value: 1, time: 8.9 })
  ctx.currentTime = 8.2
  engine.update(frame({ night: 1 }))
  const held = dayGain.gain.events.filter((e) => e.type === 'set').at(-1)
  assert.ok(
    Math.abs(held.value - 2 / 9) < 1e-8,
    'fade reversal holds interpolated gain, not its endpoint',
  )
  engine.setHidden(true)
  engine.update(frame({ night: 1, hidden: true }))
  engine.setHidden(false)
  await flush()
  assert.equal(factory.made.filter((m) => m.src.includes('bgm-') && !m.paused).length, 1)
  assert.ok(factory.made.find((m) => m.src.endsWith('bgm-day.mp3')).paused)
  assert.ok(!factory.made.find((m) => m.src.endsWith('bgm-night.mp3')).paused)
  assert.deepEqual(errors, [])
})

test('mix | obsolete successful loads never fade in after replacement or same-source resume', async () => {
  const factory = fakeMediaFactory()
  const completions = []
  const { engine, ctx } = makeEngine({
    media: (src) => {
      const el = factory(src)
      if (src.includes('bgm-'))
        el.play = function () {
          this.plays++
          this.paused = false
          return new Promise((resolve) => {
            completions.push({ src, resolve })
          })
        }
      return el
    },
  })
  engine.update(frame())
  engine.setMaster(true)
  ctx.currentTime = 1
  engine.update(frame({ night: 1 }))
  ctx.currentTime = 1.65
  engine.update(frame({ night: 1 }))
  assert.equal(completions.length, 2)
  completions[0].resolve()
  await flush()
  assert.equal(engine.diagnostics().score.dayTarget, 0)
  assert.equal(engine.diagnostics().score.nightTarget, 0, 'new loading source remains silent')
  completions[1].resolve()
  await flush()
  assert.equal(engine.diagnostics().score.nightTarget, 1)
  engine.voiceHost.speaking(true)
  engine.setHidden(true)
  engine.update(frame({ night: 0.5, hidden: true }))
  engine.setHidden(false)
  assert.equal(completions.length, 3, 'twilight resume retains night')
  engine.setMaster(false)
  engine.setMaster(true)
  assert.equal(completions.length, 4)
  completions[2].resolve()
  await flush()
  assert.equal(
    engine.diagnostics().score.nightTarget,
    0,
    'stale same-source play cannot skip the new fade',
  )
  completions[3].resolve()
  await flush()
  const diag = engine.diagnostics()
  assert.equal(diag.score.dayTarget, 0)
  assert.equal(diag.score.nightTarget, 1)
  assert.equal(diag.score.duckTarget, regions.DUCK_LEVEL, 'switching does not reset speech ducking')
  assert.equal(factory.made.filter((m) => m.src.includes('bgm-') && !m.paused).length, 1)
  assert.equal(factory.made.filter((m) => m.src.includes('bgm-')).length, 2)
  await engine.dispose()
})

test('mix | explicitly disabled music stays unloaded when master is enabled', async () => {
  const storage = fakeStorage({
    [prefsModule.STORAGE_KEY]: JSON.stringify({ music: false, musicVolume: 0.55 }),
  })
  const { engine, media } = makeEngine({ storage })
  engine.update(frame({ night: 0.5 }))
  engine.setMaster(true)
  await flush()
  assert.ok(!media.made.some((m) => m.src.includes('bgm-')))
  assert.equal(engine.preferences.musicVolume, 0.55)
  assert.ok(media.made.some((m) => m.src.endsWith('amb-street.mp3')))
})

test('replay | finite music ends naturally and repeats only after a six-second gap', async () => {
  const { engine, ctx, media } = makeEngine()
  engine.update(frame())
  engine.setMaster(true)
  await flush()
  const day = media.made.find((m) => m.src.endsWith('bgm-day.mp3'))
  const wind = media.made.find((m) => m.src.endsWith('amb-street.mp3'))
  assert.equal(day.loop, false)
  assert.equal(wind.loop, true)
  ctx.currentTime = 17
  day.currentTime = 123.456 // arbitrary EOF; the engine must not know asset duration
  day.finish()
  assert.equal(engine.diagnostics().score.dayTarget, 0)
  assert.equal(engine.diagnostics().media.find((m) => m.id === 'music-day').playing, false)
  assert.ok(!wind.paused, 'wind continues through the music-silent gap')
  const sourceCount = ctx.mediaSources.length
  ctx.currentTime = 22.999
  engine.update(frame())
  assert.equal(day.plays, 1)
  ctx.currentTime = 23
  engine.update(frame())
  await flush()
  assert.equal(day.plays, 2)
  assert.equal(day.currentTime, 0, 'only a naturally completed composition rewinds')
  assert.deepEqual(pathFromMedia(ctx, 'bgm-day.mp3')[1].gain.events.at(-1), {
    type: 'linear',
    value: 1,
    time: 23.9,
  })
  assert.equal(ctx.mediaSources.length, sourceCount)
  assert.equal(media.made.filter((m) => m.src.includes('bgm-')).length, 1)
})

test('replay | duplicate and obsolete ended callbacks cannot extend the gap or stop a replay', async () => {
  const { engine, ctx, media } = makeEngine()
  engine.update(frame())
  engine.setMaster(true)
  await flush()
  const day = media.made.find((m) => m.src.endsWith('bgm-day.mp3'))
  const oldEnded = [...(day.listeners.get('ended') || [])][0]
  assert.equal(typeof oldEnded, 'function')
  ctx.currentTime = 10
  day.finish()
  ctx.currentTime = 14
  day.dispatch('ended')
  oldEnded()
  ctx.currentTime = 16
  engine.update(frame())
  await flush()
  assert.equal(day.plays, 2, 'duplicates must not move the original six-second deadline')
  oldEnded()
  day.dispatch('ended') // a queued obsolete event while the new media is not at EOF
  assert.equal(engine.diagnostics().score.dayTarget, 1)
  assert.equal(engine.diagnostics().media.find((m) => m.id === 'music-day').playing, true)
  ctx.currentTime = 30
  day.finish()
  ctx.currentTime = 35.99
  engine.update(frame())
  assert.equal(day.plays, 2)
  ctx.currentTime = 36
  engine.update(frame())
  await flush()
  assert.equal(day.plays, 3, 'every natural completion gets a new gap')
})

test('replay | pause, hidden, blur and master off retain a pending gap without starting media', async () => {
  for (const action of ['paused', 'hidden', 'focused', 'master']) {
    const { engine, ctx, media } = makeEngine()
    engine.update(frame())
    engine.setMaster(true)
    await flush()
    const day = media.made.find((m) => m.src.endsWith('bgm-day.mp3'))
    ctx.currentTime = 10
    day.finish()
    ctx.currentTime = 12
    const toggle = (active) => {
      if (action === 'paused') engine.setPaused(!active)
      if (action === 'hidden') engine.setHidden(!active)
      if (action === 'focused') engine.setFocused(active)
      if (action === 'master') engine.setMaster(active)
    }
    toggle(false)
    // AudioContext.currentTime does not advance while suspended.
    engine.update(frame({ paused: action === 'paused', hidden: action === 'hidden' }))
    await flush()
    assert.equal(day.plays, 1, action)
    toggle(true)
    await flush()
    assert.equal(day.plays, 1, action + ' must not bypass the remaining gap on resume')
    ctx.currentTime = 15.99
    engine.update(frame())
    assert.equal(day.plays, 1, action)
    ctx.currentTime = 16
    engine.update(frame())
    await flush()
    assert.equal(day.plays, 2, action)
    await engine.dispose()
  }
})

test('replay | EOF racing with suspension still preserves a gap and ignores the queued end event', async () => {
  const { engine, ctx, media } = makeEngine()
  engine.update(frame())
  engine.setMaster(true)
  await flush()
  const day = media.made.find((m) => m.src.endsWith('bgm-day.mp3'))
  const queuedEnded = [...day.listeners.get('ended')][0]
  ctx.currentTime = 10
  // The native media reached EOF, but its queued ended event has not run yet.
  day.ended = true
  day.paused = true
  engine.setHidden(true)
  queuedEnded()
  engine.setHidden(false)
  await flush()
  assert.equal(
    day.plays,
    1,
    'resume must not bypass the EOF pause just because its event was delayed',
  )
  ctx.currentTime = 16
  engine.update(frame())
  await flush()
  assert.equal(day.plays, 2)
})

test('replay | completion invalidates an unresolved play so a late fulfillment cannot skip the gap', async () => {
  const factory = fakeMediaFactory()
  const completions = []
  const { engine, ctx } = makeEngine({
    media: (src) => {
      const el = factory(src)
      if (src.endsWith('bgm-day.mp3'))
        el.play = function () {
          this.plays++
          this.ended = false
          this.paused = false
          return new Promise((resolve) => completions.push(resolve))
        }
      return el
    },
  })
  engine.update(frame())
  engine.setMaster(true)
  const day = factory.made.find((m) => m.src.endsWith('bgm-day.mp3'))
  ctx.currentTime = 10
  day.finish()
  completions[0]()
  await flush()
  assert.equal(engine.diagnostics().score.dayTarget, 0)
  ctx.currentTime = 15.99
  engine.update(frame())
  assert.equal(day.plays, 1)
  ctx.currentTime = 16
  engine.update(frame())
  assert.equal(day.plays, 2)
  assert.equal(engine.diagnostics().score.dayTarget, 0, 'new play must resolve before fading in')
  ctx.currentTime = 18
  completions[1]()
  await flush()
  assert.deepEqual(pathFromMedia(ctx, 'bgm-day.mp3')[1].gain.events.at(-1), {
    type: 'linear',
    value: 1,
    time: 18.9,
  })
})

test('replay | disabling music prevents repeats even if its deadline passes', async () => {
  const { engine, ctx, media } = makeEngine()
  engine.update(frame())
  engine.setMaster(true)
  await flush()
  const day = media.made.find((m) => m.src.endsWith('bgm-day.mp3'))
  ctx.currentTime = 10
  day.finish()
  engine.setLayer('music', false)
  ctx.currentTime = 20
  engine.update(frame())
  await flush()
  assert.equal(day.plays, 1)
  engine.setLayer('music', true)
  await flush()
  assert.equal(day.plays, 2, 'elapsed gap may replay only once music is explicitly reenabled')
})

test('replay | changing score during a gap cancels the old repeat and disposal removes ended listeners', async () => {
  const { engine, ctx, media } = makeEngine()
  engine.update(frame())
  engine.setMaster(true)
  await flush()
  const day = media.made.find((m) => m.src.endsWith('bgm-day.mp3'))
  const oldEnded = [...(day.listeners.get('ended') || [])][0]
  ctx.currentTime = 10
  day.finish()
  ctx.currentTime = 11
  engine.update(frame({ night: 1 }))
  await flush()
  const night = media.made.find((m) => m.src.endsWith('bgm-night.mp3'))
  assert.ok(night && !night.paused, 'an already-ended song needs no extra handoff fade')
  ctx.currentTime = 17
  engine.update(frame({ night: 1 }))
  oldEnded()
  await flush()
  assert.equal(day.plays, 1)
  assert.equal(night.plays, 1)
  assert.equal(media.made.filter((m) => m.src.includes('bgm-') && !m.paused).length, 1)
  const nightEnded = [...night.listeners.get('ended')][0]
  await engine.dispose()
  assert.equal(day.listeners.get('ended')?.size ?? 0, 0)
  assert.equal(night.listeners.get('ended')?.size ?? 0, 0)
  nightEnded()
  day.finish()
  ctx.currentTime = 30
  engine.update(frame({ night: 1 }))
  assert.equal(day.plays, 1)
  assert.equal(night.plays, 1)
})

test('mix | localized ambience keeps faint wind plus one detail, with stable priority', async () => {
  const all = { market: 0.9, street: 1, woods: 0.8, water: 1, night: 0.7 }
  const targets = regions.ambientTargets(all, 0)
  assert.ok(targets.street > 0 && targets.street <= 0.1)
  assert.equal(Object.entries(targets).filter(([k, v]) => k !== 'street' && v > 0).length, 1)
  assert.equal(targets.water, 1)
  assert.equal(
    regions.ambientTargets(all, 0, 'market').market,
    0.9,
    'small challenger does not churn',
  )
  const avenue = regions.ambientTargets(
    { market: 0, street: 1, woods: 0.18, water: 0, night: 0 },
    0,
  )
  assert.equal(avenue.woods, 0, 'incidental avenue bird weight is not another continuous bed')
  const { engine, ctx, media } = makeEngine()
  engine.setCity('test', {
    segments: [],
    streams: [],
    plan: {
      zones: [
        { kind: 'bazaar', rect: [-100, -100, 200, 200] },
        { kind: 'forest', rect: [900, -100, 200, 200] },
      ],
    },
  })
  engine.update(frame({ x: 0, z: 0 }))
  engine.setMaster(true)
  await flush()
  ctx.currentTime = 3
  engine.update(frame({ x: 1000, z: 0 }))
  const marketGain = pathFromMedia(ctx, 'amb-market.mp3')[1]
  assert.deepEqual(marketGain.gain.events.at(-1), { type: 'linear', value: 0, time: 4.2 })
  for (let i = 0; i < 30; i++) {
    ctx.currentTime += 0.1
    engine.update(frame({ x: i % 2 ? 0 : 1000, z: 0 }))
    await flush()
    const active = media.made.filter((m) => m.src.includes('amb-') && !m.paused)
    assert.ok(active.length <= 2, 'wind plus at most one local bed, even while rapidly moving')
  }
})

test('mix | quieter defaults preserve explicitly saved music and volume choices', () => {
  assert.ok(prefsModule.DEFAULT_PREFERENCES.musicVolume <= 0.25)
  assert.ok(prefsModule.DEFAULT_PREFERENCES.ambientVolume <= 0.5)
  for (const music of [true, false]) {
    const storage = fakeStorage({
      [prefsModule.STORAGE_KEY]: JSON.stringify({ music, musicVolume: 0.55 }),
    })
    const { engine } = makeEngine({ storage })
    assert.equal(engine.preferences.music, music)
    assert.equal(engine.preferences.musicVolume, 0.55)
    assert.equal(engine.preferences.master, false)
  }
})

test('engine | voice speech ducks music and releases, ambient is left alone', async () => {
  const { engine, ctx } = makeEngine()
  engine.setCity(cityById('changan'), new Ground(cityById('changan')))
  engine.update(frame({ x: -2955, z: 844 }))
  engine.setMaster(true)
  await flush()
  const host = engine.voiceHost
  assert.ok(host && host.context === ctx && host.input && typeof host.speaking === 'function')
  assert.equal(typeof host.resume, 'function')

  const gainTargets = () =>
    ctx.nodes
      .filter((node) => node.kind === 'gain')
      .flatMap((node) => node.gain.events.filter((event) => event.type === 'target'))
  host.speaking(true)
  const duckOn = gainTargets().find(
    (event) =>
      Math.abs(event.value - regions.DUCK_LEVEL) < 1e-6 &&
      Math.abs(event.constant - regions.DUCK_ATTACK) < 1e-6,
  )
  assert.ok(duckOn, 'music duck attack scheduled')
  host.speaking(true)
  const duckCount = gainTargets().filter(
    (e) => Math.abs(e.value - regions.DUCK_LEVEL) < 1e-6,
  ).length
  assert.equal(duckCount, 1, 'duplicate speaking state does not reschedule')
  host.speaking(false)
  const duckOff = gainTargets().find(
    (event) =>
      Math.abs(event.value - 1) < 1e-6 && Math.abs(event.constant - regions.DUCK_RELEASE) < 1e-6,
  )
  assert.ok(duckOff, 'music duck release scheduled')

  const ambientGain = pathFromMedia(ctx, 'amb-market.mp3')[1]
  const before = lastTarget(ambientGain).value
  host.speaking(true)
  await flush()
  assert.ok(Math.abs(lastTarget(ambientGain).value - before) < 1e-6, 'ambient is not ducked')
})

test('engine | hoofbeats follow speed, release their nodes and stop on pause or city switch', async () => {
  const { engine, ctx, fetchImpl } = makeEngine()
  engine.setCity(cityById('changan'), new Ground(cityById('changan')))
  engine.update(frame({ x: 0, z: 2500, speed: 0, riding: true }))
  engine.setMaster(true)
  await flush()
  assert.equal(fetchImpl.calls.length, 0, 'hoof bank is not fetched before riding')

  engine.update(frame({ x: 0, z: 2500, speed: 6.17, riding: true }))
  await flush()
  assert.equal(fetchImpl.calls.length, 1)
  assert.ok(fetchImpl.calls[0].url.endsWith('/audio/hoof.mp3'))
  const sourceCount = () => ctx.startedSources.length
  for (let i = 0; i < 40; i++) {
    ctx.currentTime += 0.05
    engine.update(frame({ x: 0, z: 2500, speed: 6.17, riding: true }))
  }
  await flush()
  const slowCount = sourceCount()
  assert.ok(slowCount >= 3 && slowCount <= 9, 'walk/trot cadence ' + slowCount)
  for (const source of ctx.startedSources) {
    assert.ok(source.buffer, 'hoof source has decoded buffer')
    assert.equal(source.outputs.size, 1)
    assert.equal([...source.outputs][0].kind, 'gain')
    const when = source.startCalls[0].when
    assert.ok(when >= 0 && when <= ctx.currentTime + 0.1)
    assert.ok(source.startCalls[0].offset >= 0 && source.startCalls[0].offset < 1.5)
  }
  // Simulate natural end: the source disconnects itself exactly once.
  const endedSource = ctx.startedSources[0]
  const disconnectsBefore = endedSource.disconnects
  endedSource.onended?.()
  assert.equal(endedSource.disconnects, disconnectsBefore + 1)
  endedSource.onended?.()
  assert.equal(endedSource.disconnects, disconnectsBefore + 1)

  // Faster riding yields more hits per second.
  const beforeFast = sourceCount()
  for (let i = 0; i < 40; i++) {
    ctx.currentTime += 0.05
    engine.update(frame({ x: 0, z: 2500, speed: 14.1, riding: true }))
  }
  await flush()
  const fastHits = sourceCount() - beforeFast
  assert.ok(fastHits > slowCount, 'gallop ' + fastHits + ' vs ' + slowCount)

  // Stopping or pausing releases active one-shots and stops scheduling.
  engine.setPaused(true)
  await flush()
  assert.ok(
    ctx.startedSources.filter((s) => s !== endedSource).every((s) => s.stopCalls.length >= 1),
  )
  const pausedAt = sourceCount()
  ctx.currentTime += 1
  engine.update(frame({ x: 0, z: 2500, speed: 8, riding: true, paused: true }))
  assert.equal(sourceCount(), pausedAt)
  engine.setPaused(false)
  await flush()

  // City switch releases active hooves and never downloads the bank twice.
  engine.update(frame({ x: 0, z: 2500, speed: 8, riding: true }))
  await flush()
  engine.setCity(cityById('beijing'), new Ground(cityById('beijing')))
  await flush()
  assert.ok(
    ctx.startedSources.filter((s) => s !== endedSource).every((s) => s.stopCalls.length >= 1),
  )
  assert.equal(fetchImpl.calls.length, 1)

  // Dismounting stops new hits.
  const afterCity = sourceCount()
  ctx.currentTime += 0.2
  engine.update(frame({ x: 0, z: 2500, speed: 0, riding: false }))
  await flush()
  assert.equal(sourceCount(), afterCity)
})

test('engine | hidden, blur, pause and dispose suspend or release without duplicate calls', async () => {
  const { engine, ctx, media } = makeEngine()
  engine.setCity(cityById('changan'), new Ground(cityById('changan')))
  engine.update(frame({ x: -2955, z: 844 }))
  engine.setMaster(true)
  await flush()
  const day = media.made.find((m) => m.src.endsWith('bgm-day.mp3'))
  assert.equal(ctx.suspends, 0)
  assert.equal(ctx.state, 'running')

  engine.setHidden(true)
  await flush()
  assert.equal(ctx.suspends, 1)
  assert.ok(day.paused)
  engine.setHidden(true)
  await flush()
  assert.equal(ctx.suspends, 1, 'no duplicate suspend')
  engine.setHidden(false)
  await flush()
  assert.ok(ctx.resumes >= 2)
  assert.ok(!day.paused)

  engine.setFocused(false)
  await flush()
  assert.equal(ctx.suspends, 2)
  assert.ok(day.paused)
  engine.setFocused(true)
  await flush()
  assert.ok(!day.paused)

  engine.update(frame({ x: -2955, z: 844, paused: true }))
  await flush()
  assert.equal(ctx.suspends, 3)
  assert.ok(day.paused)
  engine.update(frame({ x: -2955, z: 844, paused: false }))
  await flush()
  assert.ok(!day.paused)

  await engine.dispose()
  assert.equal(ctx.closes, 1)
  assert.ok(media.made.every((m) => m.paused))
  assert.ok(ctx.nodes.some((node) => node.disconnects > 0))
})

test('engine | media, hoof and context failures isolate to their layer and do not retry each frame', async () => {
  const { engine, ctx, media, fetchImpl, errors } = makeEngine({
    media: fakeMediaFactory({ failPlay: (src) => src.endsWith('amb-market.mp3') }),
    fetch: fakeFetch(async () => {
      throw Error('offline')
    }),
  })
  engine.setCity(cityById('changan'), new Ground(cityById('changan')))
  engine.update(frame({ x: -2955, z: 844 }))
  engine.setMaster(true)
  await flush()
  assert.ok(errors.some((e) => e.layer === 'amb-market'))
  assert.ok(media.made.some((m) => m.src.endsWith('bgm-day.mp3')))
  const day = media.made.find((m) => m.src.endsWith('bgm-day.mp3'))
  assert.ok(!day.paused, 'other layers keep playing')
  const market = media.made.find((m) => m.src.endsWith('amb-market.mp3'))
  const failedPlays = market.plays
  for (let i = 0; i < 6; i++) {
    ctx.currentTime += 0.4
    engine.update(frame({ x: -2955, z: 844 }))
  }
  await flush()
  assert.equal(market.plays, failedPlays, 'failed media is not retried every frame')
  assert.ok(engine.snapshot().failed.some((id) => id.includes('market')))

  // Hoof bank failure: no repeated fetch, no sources, visuals continue.
  engine.update(frame({ x: -2955, z: 844, speed: 8, riding: true }))
  await flush()
  const hoofFetches = fetchImpl.calls.filter((c) => c.url.endsWith('/audio/hoof.mp3')).length
  assert.equal(hoofFetches, 1)
  for (let i = 0; i < 5; i++) {
    ctx.currentTime += 0.3
    engine.update(frame({ x: -2955, z: 844, speed: 8, riding: true }))
  }
  await flush()
  assert.equal(fetchImpl.calls.filter((c) => c.url.endsWith('/audio/hoof.mp3')).length, 1)
  assert.equal(ctx.startedSources.length, 0)
  assert.ok(errors.some((e) => e.layer === 'hoof'))

  // A context creation failure is caught; no throw reaches the render loop.
  const broken = makeEngine({
    createContext: () => {
      throw Error('no web audio')
    },
  })
  assert.doesNotThrow(() => broken.engine.setMaster(true))
  assert.doesNotThrow(() => broken.engine.update(frame()))
  await flush()
  assert.ok(broken.engine.snapshot().failed.includes('context'))
  assert.equal(broken.engine.snapshot().unlocked, false)
})

test('engine | a blocked media play waits for the next explicit unlock instead of retrying each frame', async () => {
  const media = fakeMediaFactory({ blockOnce: (src) => src.endsWith('bgm-day.mp3') })
  const { engine, ctx, errors } = makeEngine({ media })
  engine.setCity(cityById('changan'), new Ground(cityById('changan')))
  engine.update(frame())
  engine.setMaster(true)
  await flush()
  const day = media.made.find((m) => m.src.endsWith('bgm-day.mp3'))
  assert.equal(day.plays, 1)
  assert.equal(errors.length, 0)
  assert.ok(!engine.snapshot().failed.some((id) => id.includes('music')))
  for (let i = 0; i < 6; i++) {
    ctx.currentTime += 0.3
    engine.update(frame())
  }
  await flush()
  assert.equal(day.plays, 1, 'blocked element is not retried every frame')
  const street = media.made.find((m) => m.src.endsWith('amb-street.mp3'))
  assert.ok(!street.paused, 'other layers still play')
  // The next explicit click clears the blocked flag and retries once.
  engine.setMaster(false)
  engine.setMaster(true)
  await flush()
  assert.equal(day.plays, 2)
  assert.ok(!day.paused)
})

test('engine | pausing a pending media play does not permanently fail the layer', async () => {
  for (const action of ['master', 'hidden', 'layer', 'dispose']) {
    let rejectPlay
    const media = fakeMediaFactory()
    const { engine, errors } = makeEngine({
      media: (src) => {
        const element = media(src)
        if (src.endsWith('bgm-day.mp3')) {
          element.play = function () {
            this.plays++
            this.paused = false
            if (this.plays > 1) return Promise.resolve()
            return new Promise((_, reject) => {
              rejectPlay = reject
            })
          }
        }
        return element
      },
    })
    engine.update(frame())
    engine.setMaster(true)
    const day = media.made.find((m) => m.src.endsWith('bgm-day.mp3'))
    if (action === 'master') engine.setMaster(false)
    if (action === 'hidden') engine.setHidden(true)
    if (action === 'layer') engine.setLayer('music', false)
    if (action === 'dispose') await engine.dispose()
    // Browsers reject an unresolved play() when pause() interrupts loading.
    // Settle after a new play has started to exercise the stale-request race.
    if (action === 'master') engine.setMaster(true)
    if (action === 'hidden') engine.setHidden(false)
    if (action === 'layer') engine.setLayer('music', true)
    rejectPlay(Object.assign(new Error('play interrupted by pause'), { name: 'AbortError' }))
    await flush()
    assert.deepEqual(errors, [], action + ' must not report an obsolete play failure')
    assert.ok(!engine.snapshot().failed.includes('music-day'), action)
    if (action !== 'dispose') {
      assert.equal(day.plays, 2, action)
      assert.equal(day.paused, false, action + ' keeps the new playback alive')
      await engine.dispose()
    }
  }
})

test('engine | diagnostics exposes read-only state for DEV verification', async () => {
  const { engine } = makeEngine()
  engine.setCity(cityById('changan'), new Ground(cityById('changan')))
  engine.update(frame({ x: -2955, z: 844, height: 4, night: 0.5 }))
  const before = engine.diagnostics()
  assert.equal(before.preferences.master, false)
  assert.equal(before.lifecycle.unlocked, false)
  assert.equal(before.lifecycle.contextState, 'none')
  assert.equal(before.sources.hoof, 0)
  assert.equal(before.sources.media, 0)
  assert.equal(before.media.length, 0)
  assert.equal(before.region.city, 'changan')
  assert.equal(before.region.zone, 'market')
  assert.ok(before.region.weights.market > 0.6)
  assert.equal(before.region.ambient.market, 0)
  assert.ok(before.region.predicted.market > 0.5)

  engine.setMaster(true)
  await flush()
  engine.update(frame({ x: -2955, z: 844, height: 4, night: 0.5 }))
  await flush()
  const after = engine.diagnostics()
  assert.equal(after.preferences.master, true)
  assert.equal(after.lifecycle.unlocked, true)
  assert.equal(after.lifecycle.contextState, 'running')
  assert.equal(after.lifecycle.hidden, false)
  assert.equal(after.lifecycle.paused, false)
  assert.equal(after.lifecycle.suspended, false)
  assert.ok(after.sources.media >= 3)
  assert.ok(after.media.some((m) => m.id === 'amb-market' && m.playing))
  assert.ok(after.region.ambient.market > 0.5)
  assert.equal(after.score.dayTarget, 1)
  assert.equal(after.score.nightTarget, 0)
  assert.equal(after.score.speaking, false)
  assert.equal(after.score.duckTarget, 1)
  assert.ok(after.score.dayGain >= 0 && after.score.dayGain <= 1)
  assert.ok(after.score.duckGain > 0 && after.score.duckGain <= 1)
  engine.voiceHost.speaking(true)
  const ducked = engine.diagnostics()
  assert.equal(ducked.score.speaking, true)
  assert.equal(ducked.score.duckTarget, regions.DUCK_LEVEL)
  engine.voiceHost.speaking(false)
  engine.setHidden(true)
  assert.equal(engine.diagnostics().lifecycle.hidden, true)
  assert.equal(engine.diagnostics().lifecycle.suspended, true)
  engine.setHidden(false)
  engine.setPaused(true)
  assert.equal(engine.diagnostics().lifecycle.paused, true)
  engine.setPaused(false)
  engine.setCity(cityById('linan'), new Ground(cityById('linan')))
  engine.update(frame({ x: -279, z: -24, height: 2, night: 0.2 }))
  const linan = engine.diagnostics()
  assert.equal(linan.region.city, 'linan')
  assert.ok(linan.region.weights.water > 0.7)
  const json = JSON.stringify(linan)
  assert.ok(json.length < 6000)
  assert.ok(!json.includes('ArrayBuffer') && !json.includes('http'))
})

// --- voices integration ----------------------------------------------------

class FakeSubtitles {
  constructor() {
    this.hidden = true
    this.span = { textContent: '' }
    this.b = { textContent: '' }
  }
  querySelector(selector) {
    return selector === 'span' ? this.span : this.b
  }
}

const priorDocument = globalThis.document
const priorAudioContext = globalThis.AudioContext
const priorFetch = globalThis.fetch
globalThis.document = { hidden: false }
after(() => {
  if (priorDocument === undefined) delete globalThis.document
  else globalThis.document = priorDocument
  if (priorAudioContext === undefined) delete globalThis.AudioContext
  else globalThis.AudioContext = priorAudioContext
  if (priorFetch === undefined) delete globalThis.fetch
  else globalThis.fetch = priorFetch
})

function makeVoiceHost() {
  const ctx = new FakeAudioContext()
  const input = new FakeGain(ctx)
  const speaking = []
  let resumes = 0
  const host = {
    context: ctx,
    input,
    resume() {
      resumes++
      return ctx.resume()
    },
    speaking(active) {
      speaking.push(active)
    },
  }
  return {
    ctx,
    input,
    host,
    speaking,
    get resumes() {
      return resumes
    },
  }
}

const sampleClip = {
  duration: 3,
  start: 1,
  words: '这只盏，能配成一对么？',
  mouth: '',
  articulation: '',
}

const sampleLine = (overrides = {}) => ({
  id: '1/1/0',
  key: 'potAsk-f',
  voice: sampleClip,
  age: 0.2,
  label: '客人',
  exchange: false,
  left: -0.2,
  strength: 0.5,
  ...overrides,
})

function fakeBankFetch() {
  let resolveFetch
  let rejectFetch
  const calls = []
  const impl = (url, init) => {
    calls.push({ url: String(url), init })
    return new Promise((resolve, reject) => {
      resolveFetch = resolve
      rejectFetch = reject
    })
  }
  impl.calls = calls
  impl.resolve = () => resolveFetch({ ok: true, arrayBuffer: async () => new ArrayBuffer(16) })
  impl.reject = (error = Error('offline')) => rejectFetch(error)
  return impl
}

test('voices | shared host context, lazy bank wait, subtitles and first-line offset', async () => {
  const bundle = makeVoiceHost()
  const { ctx, input, host, speaking } = bundle
  const subtitles = new FakeSubtitles()
  const unavailable = []
  const bankFetch = fakeBankFetch()
  globalThis.fetch = bankFetch
  globalThis.AudioContext = class {
    constructor() {
      throw Error('Voices must use the shared host context')
    }
  }
  const voices = new Voices(
    subtitles,
    () => unavailable.push('failed'),
    () => host,
  )
  assert.equal(voices.enabled, false)
  assert.equal(voices.waiting, false)
  assert.equal(bankFetch.calls.length, 0)

  const line = sampleLine()
  voices.update(line, false)
  assert.equal(subtitles.hidden, false)
  assert.equal(subtitles.span.textContent, '客人')
  assert.equal(subtitles.b.textContent, sampleClip.words)
  assert.equal(ctx.startedSources.length, 0)

  const pending = voices.toggle()
  assert.equal(voices.enabled, true)
  assert.equal(voices.waiting, true)
  assert.equal(bankFetch.calls.length, 1)
  assert.match(bankFetch.calls[0].url, /street/)
  assert.equal(typeof pending.then, 'function')
  bankFetch.resolve()
  await pending
  assert.equal(voices.waiting, false)
  assert.equal(unavailable.length, 0)
  assert.ok(bundle.resumes >= 1)

  ctx.currentTime = 5
  voices.update(line, false)
  assert.equal(ctx.startedSources.length, 1)
  const source = ctx.startedSources[0]
  assert.equal(source.context, ctx)
  assert.equal(source.startCalls.length, 1)
  assert.deepEqual(source.startCalls[0], {
    when: 5,
    offset: sampleClip.start + line.age,
    duration: sampleClip.duration - line.age,
  })
  const path = [source]
  while (path.at(-1).outputs.size) path.push([...path.at(-1).outputs][0])
  assert.ok(path.includes(input), 'voice output feeds the shared voice input bus')
  assert.ok(!ctx.connections.some(([from, to]) => from === source && to === ctx.destination))
  const gain = source.outputs.values().next().value
  const pan = gain.outputs.values().next().value
  assert.ok(Math.abs(lastTarget(gain).value - 0.89 * line.strength) < 1e-6)
  assert.ok(Math.abs(lastTarget(gain).constant - 0.054) < 1e-6)
  const panTarget = pan.pan.events.filter((event) => event.type === 'target').at(-1)
  assert.ok(Math.abs(panTarget.value - line.left) < 1e-6)
  assert.ok(Math.abs(panTarget.constant - 0.077) < 1e-6)
  assert.equal(speaking.at(-1), true)

  // Small clock drift keeps the same source; a large jump restarts at the new age.
  ctx.currentTime = 5.1
  voices.update(sampleLine({ age: 0.3 }), false)
  assert.equal(ctx.startedSources.length, 1)
  ctx.currentTime = 5.2
  voices.update(sampleLine({ age: 0.05 }), false)
  assert.equal(ctx.startedSources.length, 2)
  assert.ok(source.stopCalls.length >= 1)
  assert.deepEqual(ctx.startedSources[1].startCalls[0], {
    when: 5.2,
    offset: sampleClip.start + 0.05,
    duration: sampleClip.duration - 0.05,
  })
})

test('voices | pause, hidden and toggle off stop sources and release ducking', async () => {
  const { ctx, host, speaking } = makeVoiceHost()
  const subtitles = new FakeSubtitles()
  const bankFetch = fakeBankFetch()
  globalThis.fetch = bankFetch
  globalThis.AudioContext = undefined
  const voices = new Voices(
    subtitles,
    () => {},
    () => host,
  )
  const pending = voices.toggle()
  bankFetch.resolve()
  await pending
  const line = sampleLine()
  ctx.currentTime = 2
  voices.update(line, false)
  assert.equal(speaking.at(-1), true)
  const source = ctx.startedSources[0]

  voices.update(line, true)
  assert.equal(source.stopCalls.length, 1)
  assert.equal(speaking.at(-1), false)
  assert.equal(subtitles.hidden, false, 'subtitle remains while paused')
  const count = ctx.startedSources.length
  ctx.currentTime = 2.5
  voices.update(line, true)
  assert.equal(ctx.startedSources.length, count)
  voices.update(line, false)
  assert.equal(ctx.startedSources.length, count + 1)
  assert.equal(speaking.at(-1), true)

  globalThis.document.hidden = true
  voices.update(line, false)
  assert.equal(speaking.at(-1), false)
  const hiddenCount = ctx.startedSources.length
  globalThis.document.hidden = false
  voices.update(line, false)
  assert.equal(ctx.startedSources.length, hiddenCount + 1)
  assert.equal(speaking.at(-1), true)

  voices.update(undefined, false)
  assert.equal(subtitles.hidden, true)
  assert.equal(speaking.at(-1), false)

  voices.update(line, false)
  assert.equal(speaking.at(-1), true)
  voices.toggle()
  assert.equal(voices.enabled, false)
  assert.equal(speaking.at(-1), false)
  assert.ok(ctx.startedSources.at(-1).stopCalls.length >= 1)
  assert.ok(ctx.startedSources.at(-1).disconnects >= 1)
})

test('voices | an unavailable shared host never creates an unmanaged context or fetches', async () => {
  const bankFetch = fakeBankFetch()
  globalThis.fetch = bankFetch
  let contexts = 0
  globalThis.AudioContext = class extends FakeAudioContext {
    constructor() {
      super()
      contexts++
    }
  }
  const unavailable = []
  const subtitles = new FakeSubtitles()
  const voices = new Voices(
    subtitles,
    () => unavailable.push('failed'),
    () => undefined,
  )
  voices.update(sampleLine(), false)
  voices.toggle()
  assert.equal(contexts, 0, 'shared-host failure must not bypass the mixer')
  assert.equal(bankFetch.calls.length, 0)
  assert.equal(voices.enabled, false)
  assert.equal(voices.waiting, false)
  assert.deepEqual(unavailable, ['failed'])
  assert.equal(subtitles.hidden, false)
})

test('voices | failed bank disables voices, reports unavailable and keeps subtitles', async () => {
  const { host } = makeVoiceHost()
  const subtitles = new FakeSubtitles()
  const unavailable = []
  const bankFetch = fakeBankFetch()
  globalThis.fetch = bankFetch
  globalThis.AudioContext = undefined
  const voices = new Voices(
    subtitles,
    () => unavailable.push('failed'),
    () => host,
  )
  const line = sampleLine()
  voices.update(line, false)
  assert.equal(subtitles.hidden, false)
  const pending = voices.toggle()
  assert.equal(voices.waiting, true)
  bankFetch.reject(Error('slow network timeout'))
  await pending
  assert.equal(voices.enabled, false)
  assert.equal(voices.waiting, false)
  assert.deepEqual(unavailable, ['failed'])
  assert.equal(subtitles.hidden, false, 'subtitles stay available without audio')
  assert.equal(subtitles.b.textContent, sampleClip.words)
})

test('voices | activeSources reports the playing buffer source for diagnostics', async () => {
  const { ctx, host } = makeVoiceHost()
  const bankFetch = fakeBankFetch()
  globalThis.fetch = bankFetch
  globalThis.AudioContext = undefined
  const voices = new Voices(
    new FakeSubtitles(),
    () => {},
    () => host,
  )
  assert.equal(voices.activeSources, 0)
  const pending = voices.toggle()
  bankFetch.resolve()
  await pending
  const line = sampleLine()
  ctx.currentTime = 1
  voices.update(line, false)
  assert.equal(voices.activeSources, 1)
  voices.update(line, true)
  assert.equal(voices.activeSources, 0)
  voices.update(line, false)
  assert.equal(voices.activeSources, 1)
  voices.toggle()
  assert.equal(voices.activeSources, 0)
})

// --- assets and documentation ---------------------------------------------

function mp3Duration(path) {
  const bytes = readFileSync(path)
  let offset = 0
  if (bytes.subarray(0, 3).toString() === 'ID3') {
    const size =
      ((bytes[6] & 0x7f) << 21) |
      ((bytes[7] & 0x7f) << 14) |
      ((bytes[8] & 0x7f) << 7) |
      (bytes[9] & 0x7f)
    offset = 10 + size
  }
  const bitratesV1L3 = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320]
  const bitratesV2L3 = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160]
  const sampleRates = {
    3: [44100, 48000, 32000],
    2: [22050, 24000, 16000],
    0: [11025, 12000, 8000],
  }
  let seconds = 0
  let frames = 0
  while (offset + 4 <= bytes.length) {
    if (bytes[offset] !== 0xff || (bytes[offset + 1] & 0xe0) !== 0xe0) {
      offset++
      continue
    }
    const versionBits = (bytes[offset + 1] >> 3) & 3
    const layerBits = (bytes[offset + 1] >> 1) & 3
    if (versionBits === 1 || layerBits !== 1) {
      offset++
      continue
    }
    const bitrateIndex = (bytes[offset + 2] >> 4) & 15
    const rateIndex = (bytes[offset + 2] >> 2) & 3
    if (bitrateIndex === 0 || bitrateIndex === 15 || rateIndex === 3) {
      offset++
      continue
    }
    const padding = (bytes[offset + 2] >> 1) & 1
    const version1 = versionBits === 3
    const bitrate = (version1 ? bitratesV1L3 : bitratesV2L3)[bitrateIndex] * 1000
    const rate = sampleRates[versionBits][rateIndex]
    const samples = version1 ? 1152 : 576
    const length = Math.floor(((version1 ? 144 : 72) * bitrate) / rate) + padding
    if (length < 24 || offset + length > bytes.length) {
      offset++
      continue
    }
    seconds += samples / rate
    frames++
    offset += length
  }
  assert.ok(frames > 2, 'parsed MP3 frames from ' + path)
  return seconds
}

test('assets | licensed music and original ambience exist within 8 MiB with useful lengths', () => {
  const dir = 'public/audio'
  assert.ok(existsSync(dir), 'public/audio exists')
  const expected = [
    'bgm-day.mp3',
    'bgm-night.mp3',
    'amb-market.mp3',
    'amb-street.mp3',
    'amb-woods.mp3',
    'amb-water.mp3',
    'amb-night.mp3',
    'hoof.mp3',
  ]
  let total = 0
  for (const file of expected) {
    const path = dir + '/' + file
    assert.ok(existsSync(path), 'missing ' + path)
    const size = statSync(path).size
    assert.ok(size > 8000, file + ' is too small: ' + size)
  }
  const all = readdirSync(dir)
  for (const file of all) {
    if (/\.(mp3|wav|ogg|m4a|flac)$/i.test(file)) total += statSync(dir + '/' + file).size
  }
  assert.ok(total < 8 * 1024 * 1024, 'audio total bytes ' + total)
  const day = mp3Duration(dir + '/bgm-day.mp3')
  const night = mp3Duration(dir + '/bgm-night.mp3')
  // Arrangement length may change with new music; do not lock the old 72/66 BPM renders.
  assert.ok(day >= 30, 'day BGM needs a complete composition, seconds ' + day)
  assert.ok(night >= 30, 'night BGM needs a complete composition, seconds ' + night)
  for (const file of expected.filter((f) => f.startsWith('amb-'))) {
    const seconds = mp3Duration(dir + '/' + file)
    assert.ok(seconds >= 15 && seconds <= 45, file + ' seconds ' + seconds)
  }
  const hoof = mp3Duration(dir + '/hoof.mp3')
  assert.ok(hoof > 0.5 && hoof < 3, 'hoof seconds ' + hoof)
  assert.ok(existsSync(dir + '/SOURCES.md'))
  assert.ok(existsSync('docs/soundscape.md'))
  assert.ok(existsSync('scripts/audio-synth.mjs'))
})

test('assets | legacy synthesis helpers are deterministic; docs distinguish licensed BGM from original ambience', async () => {
  const synth = await import('../scripts/audio-synth.mjs')
  assert.equal(typeof synth.mulberry32, 'function')
  assert.equal(typeof synth.pluck, 'function')
  assert.equal(typeof synth.flute, 'function')
  const a = synth.pluck(220, 0.6, 22050, 7)
  const b = synth.pluck(220, 0.6, 22050, 7)
  const c = synth.pluck(220, 0.6, 22050, 8)
  assert.deepEqual([...a], [...b], 'same seed reproduces the same plucked note')
  assert.notDeepEqual([...a], [...c], 'a different seed varies the excitation')
  assert.ok(a.every(Number.isFinite))
  assert.ok(Math.max(...a) - Math.min(...a) > 0.05)
  assert.ok(new Set(a.map((x) => Math.round(x * 500))).size > 30, 'not a flat tone')
  const f = synth.flute(440, 1.2, 22050, 3)
  assert.ok(f.every(Number.isFinite))
  assert.ok(Math.max(...f) - Math.min(...f) > 0.05)
  assert.ok(new Set(f.map((x) => Math.round(x * 500))).size > 30, 'flute has breath and vibrato')
  assert.ok(Math.abs(f[0]) < 0.05 && Math.abs(f.at(-1)) < 0.08, 'flute fades in and out')

  const sources = readFileSync('public/audio/SOURCES.md', 'utf8')
  const docs = readFileSync('docs/soundscape.md', 'utf8')
  // Signal checks above are not an audition or evidence of pleasant/non-mechanical music.
  for (const text of [sources, docs]) {
    assert.match(text, /Kevin MacLeod/)
    assert.match(text, /CC BY 4\.0/)
    assert.match(text, /Guzheng City/)
    assert.match(text, /Ripples/)
    assert.match(text, /CC0/)
    assert.match(text, /历史氛围演绎|historical/i)
    assert.match(text, /非唐代|不是唐代|不称.*唐代|非真实唐|not Tang/i)
  }
  for (const file of ['bgm-day.mp3', 'bgm-night.mp3', 'amb-market.mp3', 'hoof.mp3'])
    assert.ok(sources.includes(file), 'SOURCES.md lists ' + file)
  assert.match(sources, /six files|六个文件/)
  assert.match(sources, /原创合成/)
  assert.match(docs, /localStorage|偏好/)
  assert.match(docs, /AudioContext/)
  assert.match(docs, /duck|让出|压低/)
  assert.match(docs, /音频|试听|wav/i)
})
