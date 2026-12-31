import * as T from 'three'
import { HoofDust } from '../tang/air'
import { Riders } from '../tang/horsemen'
import { Caravan } from '../tang/camel'
import { companions, type Extra } from '../tang/bazaar'
import { gathering, type Spectator } from '../tang/festival'
import { stations as streetStations, type StreetStation } from '../tang/streetlife'
import { Neighbours } from './itinerary'
import { Street } from './dialogue'
import { Company } from './company'
import { Props } from './props'
import {
  stallYaw,
  movement,
  socket,
  type Task,
  type Action,
  type Citizen,
  type Cue,
} from './movement'
import type { Role } from './wardrobe'
export type { Citizen } from './movement'
import { randomSource } from '../geometry'
import type { Pen } from '../pen'

const cloth = [
  '#728887',
  '#a09b76',
  '#596c70',
  '#82715a',
  '#5d6470',
  '#7c5736',
  '#4c5856',
  '#c3b188',
  '#51403b',
  '#67594d',
  '#a06442',
  '#a68452',
  '#938673',
  '#7f6040',
  '#a59278',
]
const hues = [
  '#b0573a',
  '#526c76',
  '#878a5b',
  '#933831',
  '#754b5a',
  '#205355',
  '#d38d53',
  '#99613e',
  '#558279',
  '#bd7e54',
  '#8d6943',
  '#624c56',
]
const shawls = [
  '#6b8b78',
  '#ebc288',
  '#e19978',
  '#9d4038',
  '#daac5d',
  '#90a79b',
  '#a65e3d',
  '#b6bd99',
]
const under = [
  '#d8ba8e',
  '#9ea485',
  '#d79759',
  '#ac957d',
  '#c0b297',
  '#d39877',
  '#beb999',
  '#cda791',
  '#c78562',
]
const tint = (n: string) => new T.Color(n)

const roles: Role[] = ['porter', 'official', 'skirt', 'trader', 'elder', 'shawl', 'guard']
type Stall = { at: Extra; model: Citizen; partner?: { at: Extra; model: Citizen } }
type Stop = { at: StreetStation & { y: number }; model: Citizen }
export function tailor(code: number, guard: boolean, k: number): Citizen {
  const r = randomSource(code * 51439 + 773)
  let role: Role = guard
    ? 'guard'
    : roles[[0, 0, 1, 0, 2, 3, 1, 4, 2, 5, 1, 3, 0, 2, 5][Math.floor(r() * 15)]]
  // Roles can share a trade without sharing the same age or face.
  if (role === 'official' && code % 5 < 2) role = 'scribe'
  if (role === 'skirt' && code % 7 < 3) role = 'weaver'
  if (role === 'shawl' && code % 4 === 0) role = 'lute'
  const lady = role === 'lute' || role === 'weaver' || role === 'skirt' || role === 'shawl',
    port = role === 'porter'
  const choose = (a: string[]) => tint(a[Math.floor(r() * a.length)])
  const coat = guard ? tint('#813122') : choose(lady ? under : role === 'trader' ? hues : cloth)
  const trim = guard ? tint('#c08c43') : choose(lady ? shawls : port ? cloth : under)
  const drape = choose(hues)
  return {
    role,
    seed: ((code * 131.19713) % 137) / 137,
    k: 0.588 + k * 0.412,
    phase: r() * 6.283,
    skin: 0.823 + r() * 0.264,
    speed: 1.46,
    features: [2 * r() - 1, 2 * r() - 1, 2 * r() - 1],
    coat,
    trim,
    drape,
  }
}

export class Crowd {
  readonly company: Company
  private neighbours = new Neighbours()
  private props: Props
  private present: Action[] = []
  private clock = 0
  private foot = new T.Vector3()
  private deck = new T.Matrix4()
  readonly street: Street
  private cue?: Cue
  private actor = new T.Object3D()
  private extras: Stall[]
  private footprints: T.InstancedMesh<T.PlaneGeometry, T.MeshBasicMaterial>
  private box = new T.Sphere()
  private staticProps: number
  private audience: { at: Spectator; model: Citizen }[]
  private stops: Stop[] = []
  private hoofDust?: HoofDust
  caravan?: Caravan
  riders?: Riders
  private equestrians = Array.from({ length: 18 }, (_, j) => {
    const person = tailor(613 * j + 218, false, 1)
    person.role = j % 3 === 0 ? 'official' : 'guard'
    person.coat = tint(
      ['#577769', '#314f68', '#7d5336', '#90492e', '#6d7855', '#724736', '#a58662'][j % 7],
    )
    person.trim = tint(['#d7a26a', '#ab9769', '#ab683b'][j % 3])
    return person
  })
  private driver = tailor(1708, false, 1.017)
  constructor(
    public pen: Pen,
    private root: T.Group,
    count: number,
  ) {
    this.street = new Street(pen.city.id, pen.city.sites)
    this.driver.role = 'porter'
    const stalls = new Map<NonNullable<Extra['counter']>, Stall[]>()
    this.extras = (companions.get(pen) ?? []).map((at, i) => {
      const model = tailor(2267 * i + 143 * at.style, false, 0.936 + 0.007 * (i % 23))
      const stall: Stall = { at, model }
      if (at.counter) {
        const family = stalls.get(at.counter) ?? []
        family.push(stall)
        stalls.set(at.counter, family)
      }
      return stall
    })
    for (const family of stalls.values()) {
      for (const actor of family) {
        actor.partner =
          family.find((p) => p !== actor && p.at.pose === 'merchant') ??
          family.find((p) => p !== actor)
      }
    }
    if (pen.city.theme === 'tang') {
      this.riders = new Riders(pen, root)
      this.hoofDust = new HoofDust(pen, root)
    }
    this.audience = (gathering.get(pen) ?? []).map((at, i) => {
      const model = tailor(9034 + 37 * i, false, 0.95 + 0.05 * Math.sin(i))
      if (at.linked) {
        model.role = i % 3 ? 'lute' : 'skirt'
        model.k = 0.963
        model.coat = tint(under[i % under.length])
        model.drape = tint(hues[i % hues.length])
        model.trim = tint(shawls[i % shawls.length])
      }
      return { at, model }
    })
    if (pen.city.id === 'changan')
      for (const [i, at] of streetStations.entries()) {
        const y = pen.ground.height(at.x, at.z)
        if (y === null) continue
        const model = tailor(8803 * i + 719, !!at.guard, 0.93 + 0.035 * Math.sin(i * 1.73))
        this.stops.push({ at: { ...at, y }, model })
      }
    this.staticProps =
      count +
      this.extras.length +
      this.audience.length +
      this.stops.length +
      1 +
      (this.riders?.count ?? 0)
    this.company = new Company(pen, root, this.staticProps)
    this.props = new Props(root, this.staticProps)
    if (pen.city.sites.some((f) => f.id === 'xishi')) this.caravan = new Caravan(pen, root)
    const plane = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
    const shadow = new T.MeshBasicMaterial({
      color: 0x1a0e07,
      transparent: true,
      opacity: 0.51,
      depthWrite: false,
    })
    shadow.onBeforeCompile = (s) => {
      s.vertexShader =
        'varying vec2 foot;\n' +
        s.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nfoot=position.xz;',
        )
      s.fragmentShader =
        'varying vec2 foot;\n' +
        s.fragmentShader.replace(
          '#include <color_fragment>',
          '#include <color_fragment>\ndiffuseColor.a*=1.-smoothstep(.031,.494,length(foot));',
        )
    }
    // Room for the four travelling foot contacts in addition to each
    // animal's broad sky occlusion. All share the same single draw call.
    this.footprints = new T.InstancedMesh(
      plane,
      shadow,
      this.staticProps * 2 + 5 * (this.riders?.count ?? 0) + 56,
    )
    this.footprints.frustumCulled = false
    root.add(this.footprints)
  }
  begin(t: number, camera: T.Camera, low: boolean, view: T.Frustum) {
    this.clock = t
    this.present.length = 0
    this.company.begin()
    this.props.begin()
    this.footprints.count = 0
    this.hoofDust?.clear()
    this.riders?.update(t, camera, low, view, (style, x, y, z, yaw, ds, phase, k) => {
      this.place(this.equestrians[style], x, y, z, yaw, ds, 'saddle', phase, k)
    })
    this.caravan?.update(
      t,
      camera,
      (at) => {
        const d = this.box.center.set(at.x, at.y, at.z).distanceToSquared(camera.position)
        this.place(this.driver, at.x, at.y + 0.024, at.z, at.a, d, 'walk').convoy = true
      },
      ({ x, y, z, a }, k, angle, still) => {
        this.contact(x, y + 0.044, z, a, 1.64 * k, 3.11 * k)
        if ((x - camera.position.x) ** 2 + (z - camera.position.z) ** 2 < 44 ** 2)
          this.feet(x, y + 0.046, z, a, k, angle, true, still)
      },
    )
  }
  place(
    person: Citizen,
    x: number,
    y: number,
    z: number,
    yaw: number,
    d2: number,
    task: Task,
    phase = 0,
    k = person.k,
  ): Action {
    const at: Action = { person, x, y, z, yaw, d2, task, phase, k }
    if (d2 < 19 ** 2)
      at.eyeHeight = y + k * (this.company.models.get(person.role)?.eyes[0][1] ?? 1.51)
    this.present.push(at)
    return at
  }
  boatman(person: Citizen, base: T.Matrix4, d2: number, phase: number) {
    person.role = 'boatman'
    const deck = new T.Matrix4().makeTranslation(-0.919, 0.814, 4.192).premultiply(base)
    const x = deck.elements[12],
      y = deck.elements[13],
      z = deck.elements[14]
    const a = this.place(person, x, y, z, 0, d2, 'row', phase, 0.987)
    a.deck = deck
  }
  private draw(at: Action, eye: T.Vector3, low: boolean) {
    const { person, task, k, phase, x, y, z, yaw, d2 } = at
    const body = this.company.models.get(person.role)
    if (!body) return
    const t = this.clock
    const pose = movement(at, body, t, eye, low, this.cue)
    const a = this.actor
    a.position.set(x, y - 0.008, z)
    a.rotation.set(0, yaw + pose.stance + Math.PI, 0)
    a.scale.setScalar(k)
    if (task === 'saddle') {
      a.position.set(
        0.027 * Math.sin(phase - 0.37) * k,
        -0.024 - 0.022 * Math.cos(phase * 2 + 0.38) * k,
        0.012 * Math.sin(phase * 2) * k,
      )
      a.position.applyAxisAngle(T.Object3D.DEFAULT_UP, yaw)
      a.position.x += x
      a.position.y += y
      a.position.z += z
    }
    if (task === 'dance') {
      const beat = t * 2.37 + phase * 0.73
      a.rotation.y += 0.314 * Math.sin(beat)
      a.position.x += 0.089 * Math.sin(beat) * Math.cos(yaw)
      a.position.z -= 0.089 * Math.sin(beat) * Math.sin(yaw)
    }
    if (at.deck) {
      a.position.set(0, 0, 0)
      a.rotation.y = Math.PI - 0.48
    }
    a.updateMatrix()
    if (at.deck) a.matrix.premultiply(at.deck)
    this.company.enter(
      body,
      pose.level,
      a.matrix,
      person,
      pose.joints,
      pose.blink,
      this.cue?.speaker === person ? this.cue.mouth : 0,
      this.cue?.speaker === person ? this.cue.round : 0,
      this.cue?.speaker === person ? this.cue.seal : 0,
      pose.lift,
    )
    if (task === 'row' || (task === 'inspect' && d2 < 50 ** 2))
      this.props.attach(task === 'row', body, pose.joints, a.matrix)
    if (at.convoy && this.caravan) {
      this.caravan.tie(socket(this.foot, pose.joints, 13, body.fing[1][0]).applyMatrix4(a.matrix))
    }
    if (task === 'row') return
    if (task === 'saddle') {
      this.contact(x, y + 0.018, z, yaw, 1.521 * k, 2.84 * k)
      if (d2 < 44 ** 2) this.feet(x, y + 0.019, z, yaw, k, phase, false, false)
    } else if (d2 < 18 ** 2) {
      this.deck.copy(a.matrix)
      for (const index of [16, 20]) {
        const foot = socket(this.foot, pose.joints, index, body.J[index]).applyMatrix4(this.deck)
        const contact = 1 - T.MathUtils.smoothstep(foot.y - y, 0.07, 0.215)
        if (contact > 0.06)
          this.contact(foot.x, y + 0.015, foot.z, yaw, 0.391 * contact, 0.593 * contact)
      }
    } else this.contact(x, y + 0.016, z, yaw, 0.698, 0.526)
  }
  private contact(x: number, y: number, z: number, yaw: number, width: number, len: number) {
    const a = this.actor
    a.position.set(x, y, z)
    a.scale.set(width, 1, len)
    a.rotation.set(0, yaw, 0)
    a.updateMatrix()
    this.footprints.setMatrixAt(this.footprints.count++, a.matrix)
  }
  // Match the stance interval, stride length and phase offsets of the GPU
  // skin in camel.ts and courser.ts. The lifted foot loses its contact patch.
  private feet(
    x: number,
    y: number,
    z: number,
    yaw: number,
    k: number,
    phase: number,
    camel: boolean,
    still: boolean,
  ) {
    const s = Math.sin(yaw),
      c = Math.cos(yaw),
      stance = camel ? 0.59 : 0.615
    const dusty = !still && Math.abs(y - this.pen.ground.elevation(x, z)) < 0.176
    for (let j = 0; j < 4; j++) {
      const right = (j & 1) === 0,
        front = camel ? j < 2 : j >= 2
      const f =
        phase / (2 * Math.PI) +
        (right ? 0 : 0.5) +
        (camel ? (front ? 0 : 0.26 / (2 * Math.PI)) : front ? -0.25 : 0)
      const t = f - Math.floor(f)
      const side = (right ? 1 : -1) * (front ? 0.169 : 0.18) * k
      const along = camel ? (front ? 0.68 : -0.764) : front ? 0.537 : -0.626
      const d = (along + (still ? 0 : (0.5 - t / stance) * (camel ? 0.756 : 1.0578))) * k
      if (dusty) this.hoofDust?.trace(x + side * c + d * s, y - 0.031, z + d * c - side * s, t)
      if (still || t <= stance)
        this.contact(x + side * c + d * s, y, z + d * c - side * s, yaw, 0.32 * k, 0.438 * k)
    }
  }
  narrate(time: number, camera: T.Camera) {
    return this.street.update(time, camera, this.present, this.pen.uniforms.night.value > 0.5)
  }
  finish(camera: T.Camera, frustum: T.Frustum, low: boolean, still: boolean) {
    const pos = camera.position
    this.box.radius = 1.58
    for (const { at, model, partner } of this.extras) {
      const { x, y, z, a, pose } = at
      const range = pos.distanceToSquared(this.box.center.set(x, y + 0.91, z))
      if (range > (low ? 92 : 148) ** 2 || (range > 17 ** 2 && !frustum.intersectsSphere(this.box)))
        continue
      const inspect = pose === 'talk' && (at.trade === 2 || at.trade === 7)
      const action = this.place(
        model,
        x,
        y,
        z,
        partner ? stallYaw(at, partner.at) : a,
        range,
        inspect ? 'inspect' : pose === 'merchant' ? 'sell' : 'browse',
      )
      action.trade = at.trade
      action.focus = partner?.at ?? at.counter
      action.partner = partner?.model
    }
    for (const { at, model } of this.stops) {
      const range = pos.distanceToSquared(this.box.center.set(at.x, at.y + 0.91, at.z))
      if (range > (low ? 84 : 132) ** 2 || (range > 17 ** 2 && !frustum.intersectsSphere(this.box)))
        continue
      this.place(model, at.x, at.y, at.z, at.yaw, range, at.task)
    }
    if (this.pen.uniforms.night.value > 0.35) {
      for (const { at, model } of this.audience) {
        const { x, y, z, a } = at
        const range = pos.distanceToSquared(this.box.center.set(x, y + 0.91, z))
        if (
          range > (low ? 116 : 201) ** 2 ||
          (range > 17 ** 2 && !frustum.intersectsSphere(this.box))
        )
          continue
        this.place(model, x, y + 0.02, z, a, range, at.linked ? 'dance' : 'watch', at.step)
      }
    }
    this.neighbours.resolve(this.present, this.pen.ground, this.clock)
    for (const w of this.present) {
      if (w.task !== 'walk' || w.d2 > 30 ** 2 || !w.pause || w.focus) continue
      let best = 7.5 ** 2
      for (const { at: m } of this.extras) {
        if (m.pose !== 'merchant' || Math.abs(w.y - m.y) > 1.6) continue
        const d = (w.x - m.x) ** 2 + (w.z - m.z) ** 2
        if (d < best) {
          w.focus = m
          best = d
        }
      }
    }
    this.cue = still ? undefined : this.narrate(this.clock, camera)
    // Keep off-camera listeners in the interaction index without drawing
    // an invisible close-up mesh behind the camera.
    for (const at of this.present) {
      if (!at.deck && !at.convoy && at.d2 < 17 ** 2 && at.task !== 'saddle') {
        this.box.center.set(at.x, at.y + 0.9, at.z)
        if (!frustum.intersectsSphere(this.box)) continue
      }
      this.draw(at, pos, low)
    }
    this.company.finish()
    this.props.finish()
    this.hoofDust?.finish()
    this.footprints.visible = this.footprints.count > 0
    this.footprints.instanceMatrix.clearUpdateRanges()
    if (this.footprints.count)
      this.footprints.instanceMatrix.addUpdateRange(0, this.footprints.count * 16)
    this.footprints.instanceMatrix.needsUpdate = true
  }
  dispose() {
    this.company.dispose()
    this.props.dispose()
    this.hoofDust?.dispose()
    this.riders?.dispose()
    this.caravan?.dispose()
    this.footprints.geometry.dispose()
    this.footprints.material.dispose()
    this.footprints.dispose()
  }
}
