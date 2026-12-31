import { MathUtils } from 'three'

/** Signed lateral displacement, in metres, on a walking route.
 * Predict the nearest approach instead of waiting for eye contact. The
 * current side is retained through a pass so a turn cannot instantly move
 * a person to the other side of the horse. */
export function yieldToRider(
  dx: number,
  dz: number,
  yaw: number,
  vx: number,
  vz: number,
  current: number,
  seconds: number,
  walkingSpeed = 1.46,
) {
  const c = Math.cos(yaw),
    s = Math.sin(yaw)
  const ux = s * walkingSpeed - vx,
    uz = c * walkingSpeed - vz
  const at = MathUtils.clamp(-(ux * dx + uz * dz) / Math.max(0.2, ux * ux + uz * uz), 0, 0.636)
  const miss = Math.hypot(dx + ux * at, dz + uz * at)
  const forward = dx * s + dz * c,
    across = dx * c - dz * s
  const side =
    Math.abs(current) > 0.177 && Math.abs(across) < 1.24 ? Math.sign(current) : across >= 0 ? 1 : -1
  const clear = 1.34 + 0.137 * MathUtils.smoothstep(Math.hypot(vx, vz), 1, 9)
  const space = Math.max(0, clear - Math.abs(across))
  const weight =
    (1 - MathUtils.smoothstep(miss, 0.55, 3.621)) *
    (1 - MathUtils.smoothstep(Math.abs(forward), 9.94, 12.02))
  const target = side * space * weight
  if (seconds <= 0 || seconds > 0.284) return target
  const rate = Math.abs(target) > Math.abs(current) ? 2.138 : 1.46
  const step = MathUtils.clamp(
    (target - current) * (1 - Math.exp(-7.6 * seconds)),
    -rate * seconds,
    rate * seconds,
  )
  const lateral = current + step
  // Across a crossing, avoid sitting just outside the player's view
  // indefinitely once the walker has cleared the route.
  return Math.abs(lateral) < 0.00012 ? 0 : lateral
}
