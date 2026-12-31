import * as T from 'three'
import { solve, stride, JOINT_COUNT } from './boris/pose.js'
import type { Body } from './wardrobe'
import type { Costume } from './company'

export type Task =
  'walk' | 'stand' | 'sell' | 'browse' | 'inspect' | 'saddle' | 'dance' | 'watch' | 'row'
export type Citizen = Costume & {
  k: number
  phase: number
  speed: number
  seed: number
  memory?: Memory
}
export type Action = {
  person: Citizen
  x: number
  y: number
  z: number
  yaw: number
  d2: number
  k: number
  task: Task
  phase: number
  // A prop can be shared by both hands. Attention can belong to another
  // actor or the object on the nearby stall.
  focus?: { x: number; z: number }
  eyeHeight?: number
  partner?: Citizen
  trade?: number
  deck?: T.Matrix4
  speed?: number
  pause?: number
  together?: number
  convoy?: boolean
}
export type Cue = {
  speaker: Citizen
  listener?: Citizen
  partner?: { x: number; z: number; eyeHeight?: number }
  eyeHeight?: number
  x: number
  z: number
  mouth: number
  round: number
  seal: number
  beat: number
  progress: number
}
type Memory = {
  t: number
  prev?: number
  last: number
  x: number
  z: number
  pace: number
  step: number
  skew: number
  stance: number
  level: number
  joints: Float32Array
  blink: number
  gaze: number
  pitch: number
  gest: number
  eyes: number
  attention: number
  pitchTarget: number
  partnerYaw: number
  lift: number
}
const sin = Math.sin,
  cos = Math.cos,
  tau = 2 * Math.PI,
  clamp = T.MathUtils.clamp
const turn = (x: number) => Math.atan2(sin(x), cos(x))
const eyeFocus = (yaw: number, dx: number, dz: number) =>
  clamp(turn(Math.atan2(dx, dz) - yaw), -0.96, 0.96)
// Give a pair a stable stance before they speak. A person at the same
// edge of the counter may be well outside a comfortable glance. Orient
// the feet once, reserving about 50° for shoulders, neck and eyes.
export function stallYaw(
  home: { x: number; z: number; a: number },
  other: { x: number; z: number },
) {
  const delta = turn(Math.atan2(other.x - home.x, other.z - home.z) - home.a)
  return home.a + delta - clamp(delta, -0.917, 0.917)
}
export function movement(
  at: Action,
  body: Body,
  t: number,
  camera: T.Vector3,
  small: boolean,
  cue?: Cue,
) {
  const { person, task, x, z, d2, k, phase } = at
  const { seed, phase: q } = person
  const m = (person.memory ??= {
    t: -100,
    last: -100,
    x,
    z,
    pace: 0,
    step: 0,
    level: 2,
    skew: 0,
    stance: 0,
    joints: new Float32Array(JOINT_COUNT * 12),
    blink: 0,
    gaze: 0,
    pitch: 0,
    gest: 0,
    eyes: 0,
    attention: -Infinity,
    pitchTarget: 0,
    partnerYaw: 0,
    lift: 0,
  })
  const dt = t - m.t,
    dx = x - m.x,
    dz = z - m.z,
    meters = Math.hypot(dx, dz)
  const continuous = dt > 0 && dt < 0.286 && meters < Math.max(0.196, dt * 4.2)
  const walk = task === 'walk',
    mounted = task === 'saddle',
    dance = task === 'dance'
  const gate = small ? 7.5 : 10.2,
    mid = small ? 21 : 31
  const level =
    d2 < (gate + (m.level === 0 ? 1.12 : 0)) ** 2
      ? 0
      : d2 < (mid + (m.level === 1 ? 2 : 0)) ** 2
        ? 1
        : 2
  // Turn on the last short step, then hold a stable stance. The route
  // heading remains independent of the turn towards the other person.
  const together = walk && at.partner && at.focus ? (at.together ?? 0) : 0
  const targetAngle =
    together && at.focus ? turn(Math.atan2(at.focus.x - x, at.focus.z - z) - at.yaw) : 0
  const pending = together * clamp(targetAngle - clamp(targetAngle, -0.78, 0.78), -1.16, 1.16)
  m.stance = continuous ? T.MathUtils.damp(m.stance, pending, 14.9, dt) : pending
  const yaw = at.yaw + m.stance
  const gait = body.woman ? 0.905 : body.age > 56 ? 0.922 : 0.996
  // Distance walked, including a sidestep, drives the feet. The absolute time
  // fallback handles a cut or a tab resuming after a pause.
  const speed = walk ? (continuous ? clamp(meters / dt, 0, 2.62) : (at.speed ?? person.speed)) : 0
  m.pace = continuous ? T.MathUtils.damp(m.pace, speed, 17, dt) : speed
  if (walk) {
    const length = stride(m.pace / k, body.H, gait) * k
    m.step = continuous ? m.step + meters / length : (t * m.pace) / length + q / tau
    m.step -= Math.floor(m.step)
    const lateral =
      continuous && meters > 0.001 ? clamp(turn(Math.atan2(dx, dz) - yaw), -0.85, 0.85) : 0
    m.skew = continuous ? T.MathUtils.damp(m.skew, lateral, 12, dt) : 0
  }
  m.x = x
  m.z = z
  m.t = t
  const talking = cue?.speaker === person,
    listening = cue?.listener === person
  // Freeze only distant joint updates, never their movement through the city.
  if (
    continuous &&
    m.level === level &&
    level > 0 &&
    !talking &&
    t - m.last < (level === 1 ? 0.048 : 0.119)
  )
    return m
  m.last = t
  m.level = level
  const elapsed = continuous ? Math.min(0.25, t - (m.prev ?? t - dt)) : 0
  m.prev = t
  const watch = task === 'watch',
    inspect = task === 'inspect',
    seller = task === 'sell',
    row = task === 'row'
  const still = task === 'stand'
  const beat = dance ? t * 2.37 + phase * 0.73 : row ? t * 1.47 + phase : q + t * 0.81
  const activity = sin(beat)
  const eyes = at.focus
  const attention = listening ? cue : talking ? (cue.partner ?? eyes) : eyes
  const viewer = eyeFocus(yaw, camera.x - x, camera.z - z)
  const passing = walk && d2 < 28 && Math.cos(Math.atan2(camera.x - x, camera.z - z) - yaw) > -0.2
  let gaze = attention ? eyeFocus(yaw, attention.x - x, attention.z - z) : 0
  const facing = inspect || task === 'browse'
  const pair = facing || seller
  if (!continuous) m.attention = -Infinity
  // The listener can be taller or shorter than the speaker. Use the eyes
  // of their own rig and keep contact during the natural break in a reply.
  const target = listening ? cue : talking ? cue.partner : undefined
  if (pair && target) {
    const here = at.eyeHeight ?? at.y + body.eyes[0][1] * at.k
    m.pitchTarget = clamp(
      Math.atan2(here - (target.eyeHeight ?? here), Math.hypot(x - target.x, z - target.z)),
      -0.28,
      0.28,
    )
    m.partnerYaw = gaze
    m.attention = t + 0.38
  }
  const contact = pair && t < m.attention
  if (contact) gaze = m.partnerYaw
  const interest = 0.18 + 0.77 * T.MathUtils.smoothstep(activity, 0.463, 0.986)
  const glance = contact
    ? talking
      ? 1 - 0.55 * T.MathUtils.smoothstep(cue.progress, 0.77, 1)
      : 1
    : facing
      ? interest
      : 1
  gaze *= glance
  if (!eyes && !listening && passing) gaze = viewer * 0.69
  if (walk && !talking && !listening && eyes)
    gaze *= Math.max(together, 0.76 * (at.pause ?? 0), 0.53 * interest)
  if (walk && at.pause && !eyes && !passing) gaze += at.pause * 0.57 * sin(t * 0.863 + q)
  if (dance) gaze = 0.46 * sin(beat * 0.51)
  if (watch) gaze = 0.094 * sin(t * 0.79 + q)
  if (at.task === 'stand' && d2 < 30) gaze = viewer * 0.67
  if (talking && !attention) gaze = viewer
  const a = sin(t * 0.667 + q),
    b = sin(t * 1.71 + seed * 11)
  const speech = talking ? cue.beat : 0
  const nod =
    (contact
      ? m.pitchTarget * 0.8 + (1 - glance) * 0.38 - (body.age > 58 ? 0.025 : 0)
      : inspect
        ? 0.483 * (1 - glance) + 0.063
        : task === 'browse'
          ? 0.346 * (1 - glance)
          : seller
            ? 0.153 + 0.08 * a
            : watch
              ? -0.334
              : dance
                ? -0.088 * cos(beat)
                : 0.026) +
    0.023 * b +
    (talking ? 0.06 * speech : listening ? 0.049 * sin(t * 5 + q) : 0)
  // Eyes lead a glance. The neck and shoulders catch up independently.
  // A cut samples the new pose immediately, without blending distant scenes.
  const follow = (start: number, end: number, lambda: number) =>
    continuous ? T.MathUtils.damp(start, end, lambda, elapsed) : end
  m.eyes = follow(m.eyes, gaze, 23)
  m.gaze = follow(m.gaze, gaze, 6.78)
  m.pitch = follow(m.pitch, nod, 8.191)
  // A slight lift of brow and cheek follows a reply more slowly than the jaw.
  const expression = talking
    ? (0.526 + 0.45 * speech) * Math.sin(cue.progress * Math.PI) ** 0.65
    : listening
      ? 0.302 + 0.19 * sin(q + t * 3.68)
      : 0.076 * sin(q + t * 1.66)
  m.lift = follow(m.lift, expression, 9.92)
  const twist =
    (mounted ? 0 : (facing ? 0.412 : 0.221 + 0.17 * together) * m.gaze) +
    (dance ? 0.298 * sin(beat) : row ? 0.149 * sin(beat) : 0.034 * a)
  const rest = body.woman && still
  const fold = task === 'browse' && seed < 0.75 && !at.partner
  const greeting = talking && !inspect && !mounted && !row && !dance && !still
  const L = mounted
    ? 'reins'
    : inspect
      ? 'hold'
      : dance
        ? 'wave'
        : row
          ? 'pole'
          : rest || fold
            ? 'rest'
            : null
  const amount = greeting
    ? (0.52 + 0.423 * speech) * Math.sin(Math.PI * cue.progress) ** 0.64
    : seller
      ? 0.218 + 0.177 * activity
      : 0
  m.gest = follow(m.gest, amount, 9)
  const R = at.convoy
    ? 'lead'
    : mounted
      ? 'reins'
      : inspect
        ? 'hold'
        : dance
          ? 'wave'
          : row
            ? 'steer'
            : seller || m.gest > 0.002
              ? 'talk'
              : rest || fold
                ? 'fold'
                : null
  const blinkPeriod = 3.08 + seed * 2.73
  const before = (t + q * 1.52) % blinkPeriod
  m.blink = 1 - T.MathUtils.smoothstep(Math.abs(before - 0.121), 0.022, 0.097)
  const gest = m.gest
  const s = {
    t,
    seed,
    scale: k,
    gait,
    v: m.pace,
    go: walk ? T.MathUtils.smoothstep(m.pace, 0.02, 0.75) : 0,
    ph: m.step,
    skew: m.skew,
    mount: mounted,
    sit: mounted ? 1.448 : 0,
    lean: mounted
      ? 0.1 + 0.068 * sin(2 * phase - 0.7)
      : row
        ? 0.129 + 0.081 * sin(beat)
        : facing
          ? 0.045
          : 0,
    stoop: body.age > 58 ? 0.128 : 0,
    tilt: dance
      ? 0.112 * sin(beat + 0.73)
      : inspect
        ? 0.049 * a
        : mounted
          ? -0.028 * sin(phase)
          : 0.012 * a,
    sway: dance ? 1.3 : body.woman ? 0.806 : 0.925,
    twist,
    look: 0.834 * m.gaze + (contact ? 0.013 : 0.038) * a,
    nod: m.pitch,
    eye: clamp(m.eyes - 0.834 * m.gaze, -0.27, 0.27) + 0.017 * sin(q + Math.floor(t * 1.72) * 6.59),
    eyeUp: -m.pitch * (contact ? 0.17 : inspect ? 0.514 : 0.23),
    lift: inspect ? 0.031 + 0.031 * sin(0.974 * t + q) + 0.026 * m.pitch : 0,
    gest,
    L,
    R,
    beat,
  }
  solve(body, s, m.joints)
  return m
}
// Evaluate a joint or prop anchor using the same three rows as the skinning shader.
export function socket(out: T.Vector3, m: Float32Array, j: number, p: number[]) {
  const o = j * 12,
    [x, y, z] = p
  return out.set(
    m[o] * x + m[o + 1] * y + m[o + 2] * z + m[o + 3],
    m[o + 4] * x + m[o + 5] * y + m[o + 6] * z + m[o + 7],
    m[o + 8] * x + m[o + 9] * y + m[o + 10] * z + m[o + 11],
  )
}
