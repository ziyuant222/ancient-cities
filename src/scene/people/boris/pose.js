// Adapted from Boris Bikes (MIT, see LICENSE). Coordinates are metres,
// +Y up, -Z forward. The left hand is on -X in the body frame.
export const BONES = [
  'pelvis',
  'spine1',
  'spine2',
  'chest',
  'neck',
  'head',
  'clavL',
  'armL',
  'foreL',
  'handL',
  'clavR',
  'armR',
  'foreR',
  'handR',
  'thighL',
  'shinL',
  'footL',
  'toeL',
  'thighR',
  'shinR',
  'footR',
  'toeR',
]
const PI = Math.PI,
  TAU = PI * 2
// 22 and 23 are sockets, 24–27 are fingers, 28–29 are eyes. The four
// extra cloth joints, 30–33, are written after the rigid bone transforms.
const NB = 30
export const JOINT_COUNT = NB + 4
const cl = (x, a, b) => (x < a ? a : x > b ? b : x),
  sm = (a, b, x) => {
    const t = cl((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)
  },
  mix = (a, b, t) => a + (b - a) * t
// 3x3 matrices by rows in flat arrays; everything is reused, so walking makes no rubbish
const M = () => new Float64Array(9),
  R = Array.from({ length: NB }, M),
  P = Array.from({ length: NB }, () => new Float64Array(3)),
  t1 = M(),
  t2 = M(),
  t3 = M(),
  a3 = new Float64Array(3),
  b3 = new Float64Array(3),
  c3 = new Float64Array(3),
  d3 = new Float64Array(3)
const mul = (a, b, o) => {
  for (let i = 0; i < 9; i += 3) {
    const x = a[i],
      y = a[i + 1],
      z = a[i + 2]
    o[i] = x * b[0] + y * b[3] + z * b[6]
    o[i + 1] = x * b[1] + y * b[4] + z * b[7]
    o[i + 2] = x * b[2] + y * b[5] + z * b[8]
  }
  return o
}
/** Turn: pitch about x (positive leans back), then yaw about y (positive turns left), then roll about z. */
const euler = (x, y, z, o) => {
  const cx = Math.cos(x),
    sx = Math.sin(x),
    cy = Math.cos(y),
    sy = Math.sin(y),
    cz = Math.cos(z),
    sz = Math.sin(z)
  o[0] = cy * cz + sy * sx * sz
  o[1] = -cy * sz + sy * sx * cz
  o[2] = sy * cx
  o[3] = cx * sz
  o[4] = cx * cz
  o[5] = -sx
  o[6] = -sy * cz + cy * sx * sz
  o[7] = sy * sz + cy * sx * cz
  o[8] = cy * cx
  return o
}
const norm = (v) => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1
  v[0] /= l
  v[1] /= l
  v[2] /= l
  return v
}
/** Frame with its first row along d and the second as near n as it can be. */
const frame = (d, n, o) => {
  let x = d[0],
    y = d[1],
    z = d[2],
    k = 1 / (Math.hypot(x, y, z) || 1)
  x *= k
  y *= k
  z *= k
  const q = n[0] * x + n[1] * y + n[2] * z
  let u = n[0] - x * q,
    v = n[1] - y * q,
    w = n[2] - z * q
  k = 1 / (Math.hypot(u, v, w) || 1)
  u *= k
  v *= k
  w *= k
  o[0] = x
  o[1] = y
  o[2] = z
  o[3] = u
  o[4] = v
  o[5] = w
  o[6] = y * w - z * v
  o[7] = z * u - x * w
  o[8] = x * v - y * u
  return o
}
/** Rotation that takes direction a (with side n) to direction b (with side m). */
const F1 = M(),
  F2 = M(),
  turnTo = (a, n, b, m, o) => {
    frame(a, n, F1)
    frame(b, m, F2)
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < 3; j++)
        o[i * 3 + j] = F2[i] * F1[j] + F2[3 + i] * F1[3 + j] + F2[6 + i] * F1[6 + j]
    return o
  }
const child = (r, c, J) => {
  const p = P[r],
    m = R[r],
    q = P[c],
    a = J[c],
    b = J[r],
    x = a[0] - b[0],
    y = a[1] - b[1],
    z = a[2] - b[2]
  q[0] = p[0] + m[0] * x + m[1] * y + m[2] * z
  q[1] = p[1] + m[3] * x + m[4] * y + m[5] * z
  q[2] = p[2] + m[6] * x + m[7] * y + m[8] * z
}
/** Two bones from joint i to a target; pole shows which way the middle joint points. Returns the directions in c3, d3. */
const reach = (i, T, L1, L2, pole) => {
  const p = P[i]
  let x = T[0] - p[0],
    y = T[1] - p[1],
    z = T[2] - p[2],
    d = Math.hypot(x, y, z) || 1e-6
  const m = (L1 + L2) * 0.9995
  if (d > m) {
    x *= m / d
    y *= m / d
    z *= m / d
    d = m
  }
  const a = (L1 * L1 - L2 * L2 + d * d) / (2 * d),
    h = Math.sqrt(Math.max(0, L1 * L1 - a * a))
  const ux = x / d,
    uy = y / d,
    uz = z / d,
    q = pole[0] * ux + pole[1] * uy + pole[2] * uz
  let vx = pole[0] - ux * q,
    vy = pole[1] - uy * q,
    vz = pole[2] - uz * q
  const k = 1 / (Math.hypot(vx, vy, vz) || 1)
  vx *= k
  vy *= k
  vz *= k
  c3[0] = ux * a + vx * h
  c3[1] = uy * a + vy * h
  c3[2] = uz * a + vz * h
  d3[0] = x - c3[0]
  d3[1] = y - c3[1]
  d3[2] = z - c3[2]
}

/** What an arm can be doing: hand from the shoulder (metres for someone 1.75 m tall; x outwards, y up, z forwards), which way the palm faces, elbow. */
export const HOLD = {
  lead: {
    p: [0.109, -0.371, 0.046],
    n: [-0.86, 0.23, 0.36],
    e: [0.52, -0.61, -0.86],
    f: [-0.03, -0.67, 0.557],
  },
  reins: {
    p: [-0.071, -0.16, 0.315],
    n: [-0.95, 0.06, -0.1],
    e: [0.54, -1, -0.22],
    f: [-0.17, 0.21, 0.91],
  },
  hold: {
    p: [0.101, -0.0195, 0.1034],
    n: [-0.5, 0.866, 0],
    e: [0.34, -1, -0.19],
    f: [-0.122, -0.038, 0.993],
  },
  rest: {
    p: [-0.137, -0.348, 0.184],
    n: [-0.54, 0.17, -0.9],
    e: [0.71, -0.86, -0.14],
    f: [-0.91, -0.12, 0.31],
  },
  fold: {
    p: [-0.1, -0.313, 0.216],
    n: [-0.38, 0.15, -0.93],
    e: [0.72, -0.71, -0.32],
    f: [-0.9, -0.21, 0.26],
  },
  wave: {
    p: [0.344, 0.084, 0.147],
    n: [0.13, 0.08, 0.9],
    e: [0.92, -0.24, -0.52],
    f: [0.45, 0.82, 0.06],
  },
  talk: {
    p: [-0.04, -0.238, 0.298],
    n: [-0.54, 0.76, 0.2],
    e: [0.39, -1, -0.14],
    f: [-0.43, 0.06, 0.92],
  },
  pole: {
    p: [-0.217, 0.117, 0.258],
    n: [-0.95, 0.06, -0.2],
    e: [0.47, -1, -0.35],
    f: [-0.54, 0.2, 0.82],
  },
  steer: {
    p: [0.139, -0.304, 0.312],
    n: [-0.89, 0.1, 0.17],
    e: [1, -0.38, -0.32],
    f: [0.04, -0.08, 1.0],
  },
}
/** How far the fingers close for each arm position, at the knuckles and at the middle joints (radians more than a hand hanging loose). */
const GRIP = {
  lead: [0.81, 1.05],
  reins: [0.72, 1.02],
  hold: [-0.14, -0.084],
  fold: [0.18, 0.19],
  rest: [0.12, 0.14],
  wave: [-0.07, 0.07],
  talk: [0.057, 0.19],
  pole: [0.79, 1.09],
  steer: [0.68, 1.07],
}
const K1 = M(),
  K2 = M(),
  K3 = M()
const heel = 0.055 // where the foot turns when it lands, behind the ankle
/**
 * The caller supplies a single actor's rig and motion sample. ph is a
 * cycle of two steps, go blends with rest and v is speed in metres/sec.
 * L and R choose hand targets. look, nod and eye use radians.
 * out: Float32Array, 12 numbers a bone (three rows of four).
 */
export function solve(b, s, out) {
  const J = b.J,
    H = b.H,
    K = H / 1.75,
    go = s.go,
    v = s.v / s.scale,
    S = stride(v, H, s.gait),
    ph = s.ph,
    t = s.t,
    sd = s.seed
  const Lt = dist(J, 14, 15),
    Ls = dist(J, 15, 16),
    leg = Lt + Ls,
    sway = s.sway ?? 1
  // Grip calibrated against the 87 mm vessel. Long palms reach the lip
  // from further back. Keep the object in front of the sash as it rises.
  const F = b.fing?.[0]?.[0]
  const palmSize =
    s.L === 'hold' && F ? Math.hypot(F[0] - J[9][0], F[1] - J[9][1], F[2] - J[9][2]) - 0.0873 : 0
  const gripY = HOLD.hold.p[1] - 0.817 * palmSize,
    gripZ = HOLD.hold.p[2] + 1.154 * palmSize
  // where both feet are
  const feet = [
      [-1, 14],
      [1, 18],
    ],
    st = 0.615
  const odd = (i) => hash1(sd * 1.7 + i) * 2 - 1
  /* nobody walks quite like another */ let hipY = 9,
    low = 9
  const idle = 1 - go,
    w0 = (2 * sm(-0.43, 0.43, Math.sin(t * 0.13 + sd * 7)) - 1) * idle * sway // which leg takes the weight
  for (let k = 0; k < 2; k++) {
    const [sg, i] = feet[k],
      A = J[i + 2],
      u = (ph + (k ? 0.5 : 0)) % 1,
      T = foot[k]
    let z,
      y,
      pitch,
      reachZ =
        S *
        (st / 2 -
          0.045) /* the foot lands not far in front of the hip and stays long behind it: with even halves the knees never straighten */,
      x = A[0] * mix(1, 0.72, go)
    const at = (f, pt) => {
      // ankle for a planted foot turned by pt about heel or ball
      const g = -reachZ + S * f,
        c = Math.cos(pt),
        q = Math.sin(pt)
      if (pt >= 0) {
        z = g + heel - (heel * c - A[1] * q * -1)
        y = heel * q + A[1] * c
        z = g + heel - heel * c + A[1] * q
      } else {
        const p = -pt,
          cc = Math.cos(p),
          ss = Math.sin(p),
          Q = J[i + 3],
          dz = A[2] - Q[2],
          dy = A[1] - Q[1]
        z = g - dz + dz * cc - dy * ss
        y = Q[1] + dz * ss + dy * cc
      }
    } // the heel comes up about the joint of the toes, which stay flat on the ground
    const land = 0.34 * cl(v / 1.3, 0.3, 1.15),
      off = -(1.1 * cl(v / 1.25, 0.35, 1.1))
    if (!k && go) {
      at(0, land)
      low = y + Math.sqrt(Math.max(0.1, (leg * 0.9975) ** 2 - z * z))
    }
    if (u < st) {
      const f = u
      pitch = f < 0.1 ? land * (1 - sm(0, 0.1, f)) : off * sm(st * 0.6, st + 0.02, f) ** 1.25
      at(f, pitch)
      T.on = 1
      T.toe = Math.max(0, pitch)
    } else {
      const q = (u - st) / (1 - st)
      at(st, off * 0.96)
      const z0 = z,
        y0 = y
      at(0, land)
      const z1 = z,
        y1 = y,
        e = q * q * (3 - 2 * q),
        vz = S * (1 - st) * 0.75
      const h00 = 1 - e,
        m0 = q * (1 - q) * (1 - q),
        m1 = q * q * (q - 1)
      z = z0 * h00 + z1 * e + vz * (m0 + m1)
      y =
        y0 * (1 - sm(0, 0.8, q)) +
        y1 * sm(0.2, 1, q) +
        0.075 * cl(v, 0.4, 1.4) * Math.sin(PI * q) * (1 - q * 0.45) +
        0.05 * cl(v, 0.4, 1.4) * Math.sin(PI * Math.min(1, q * 1.7))
      pitch = mix(off, land + 0.12 * Math.sin(PI * q), sm(0, 0.72, q))
      T.on = 0
      T.toe = pitch > 0 ? pitch : pitch * sm(0, 0.3, q)
    }
    // standing still
    const ix = A[0] * mix(1.02, 1.3, hash1(sd + 3)) + sg * (s.wide || 0),
      iz = sg * (hash1(sd + 5) - 0.5) * 0.13,
      fr = sg === Math.sign(w0) ? 0 : Math.abs(w0)
    T.x = mix(ix, x, go)
    T.y = mix(A[1], y, go)
    T.z = mix(iz + 0.01, z + 0.012, go)
    T.p = pitch * go
    T.yaw = mix(-sg * (0.12 + fr * 0.12), -sg * (0.075 + 0.055 * odd(11)), go)
    if (s.skew && go) {
      const q = z * go
      T.x -= q * Math.sin(s.skew)
      T.z += q * (Math.cos(s.skew) - 1)
    }
    if (s.mount) {
      T.x = sg * 0.398
      T.y = 0.939
      T.z = -0.082
      T.p = 0.078
      T.toe = 0
      T.yaw = -sg * 0.138
    }
    const hx = J[i][0] - T.x,
      L =
        leg *
        mix(sg === Math.sign(w0) || !w0 ? 0.9985 : 0.996 - 0.012 * fr, T.on ? 0.9975 : 1.2, go)
    hipY = softMin(
      hipY,
      T.y + Math.sqrt(Math.max(0.1, L * L - hx * hx - T.z * T.z)),
      0.016 * go + 0.002,
    )
  }
  const u2 = ph * TAU,
    D = cl(v / 1.35, 0, 1.4) * go
  /* lowest just after a foot lands, highest over the straight leg, and smooth in between */ if (
    low < 9
  )
    hipY = mix(
      hipY,
      softMin(
        hipY,
        low +
          0.045 *
            K *
            cl(v / 1.3, 0.3, 1.2) *
            (1 + 0.2 * odd(12)) *
            (0.5 - 0.5 * Math.cos(u2 * 2 - 0.55)) -
          0.003,
        0.012,
      ),
      go,
    )
  const drop = J[0][1] - J[14][1]
  P[0][0] = J[0][0] + -Math.sin(u2 + 0.3) * 0.019 * go + w0 * 0.032
  P[0][1] = (s.sit ? s.sit + 0.085 * K : hipY) + drop
  P[0][2] = J[0][2] + (s.mount ? 0.021 : -0.012 * go) - (s.stoop || 0) * -0.03
  const lean = (s.lean || 0) + 0.025 * go + (s.stoop || 0) * 0.5,
    breathe = Math.sin(t * 1.5 + sd * 9) * 0.006,
    yawP = -Math.cos(u2 - 0.1) * 0.1 * D * (1 + 0.35 * odd(13)),
    list = -Math.sin(u2 + 0.1) * 0.058 * D * (1 + 0.5 * odd(14)) + w0 * 0.075
  /* the hip goes forward with its own leg and sinks on the side of the leg in the air; the shoulders answer */ euler(
    -(lean * 0.25) + (s.sit ? 0.12 : 0.03),
    yawP,
    list,
    R[0],
  )
  euler(-lean * 0.5 + breathe, -yawP * 0.4, -list * 0.2, t1)
  set(R[1], t1)
  child(0, 1, J)
  euler(-lean * 0.85, -yawP * 0.7 + (s.twist || 0) * 0.4, list * -0.35 + w0 * 0.02, R[2])
  child(1, 2, J)
  euler(-lean - (s.stoop || 0) * 0.45 - breathe, -yawP * 1.25 + (s.twist || 0), -list * 0.55, R[3])
  child(2, 3, J)
  const ly = cl(s.look || 0, -1.25, 1.25),
    np = (s.nod || 0) + (s.stoop || 0) * 0.2 + Math.sin(t * 0.7 + sd * 5) * 0.012 * idle
  euler(-lean * 0.3 - np * 0.45 - (s.stoop || 0) * 0.55, ly * 0.42 + (s.twist || 0) * 0.5, 0, R[4])
  child(3, 4, J)
  euler(
    -np + Math.cos(u2 * 2 - 0.3) * 0.012 * D,
    ly + Math.sin(t * 0.31 + sd * 3) * 0.06 * idle - yawP * 0.12,
    (s.tilt || 0) + Math.sin(t * 0.23 + sd) * 0.02 + odd(15) * 0.025 - list * 0.15,
    R[5],
  )
  child(4, 5, J)
  // legs
  for (let k = 0; k < 2; k++) {
    const [sg, i] = feet[k],
      T = foot[k]
    child(0, i, J)
    a3[0] = T.x
    a3[1] = T.y
    a3[2] = T.z
    b3[0] = sg * (s.mount ? 0.86 : 0.1)
    b3[1] = s.mount ? 0.11 : 0
    b3[2] = -1
    reach(i, a3, Lt, Ls, b3)
    limb(J, i, i + 1, c3, R[i])
    child(i, i + 1, J)
    limb(J, i + 1, i + 2, d3, R[i + 1])
    child(i + 1, i + 2, J)
    euler(T.p, T.yaw, 0, R[i + 2])
    child(i + 2, i + 3, J)
    euler(T.toe * go, T.yaw, 0, R[i + 3])
  }
  // arms
  for (let k = 0; k < 2; k++) {
    const sg = k ? 1 : -1,
      c = k ? 10 : 6,
      a = c + 1,
      f = c + 2,
      h = c + 3,
      name = k ? s.R : s.L
    let hold = name && HOLD[name]
    const sw = (k ? -1 : 1) * Math.cos(u2 - 0.22) * D * (1 + 0.3 * odd(16) + 0.16 * odd(17 + k)),
      own = name === 'talk' ? (s.gest ?? 1) : name ? 1 : 0
    /* sw: backwards is positive; the arm goes with the leg of the other side */ euler(
      0,
      -sg * sw * 0.05,
      0,
      t1,
    )
    mul(R[3], t1, R[c])
    child(3, c, J)
    child(c, a, J)
    const part = hold && own < 0.99
    if (!hold || part) loose(J, k, a, f, h, sw, go, idle, sd)
    if (part) {
      set(K1, R[a])
      set(K2, R[f])
      set(K3, R[h])
    }
    if (hold && own > 0.01) {
      let q = hold.p
      const live = Math.sin(t * 1.1 + sd * 11 + k * 2) * 0.008,
        bob = go * Math.cos(u2 * 2) * 0.006
      const C = R[3],
        tx = sg * q[0],
        tk = hold === HOLD.talk ? 1 : 0
      a3[0] = tx * K
      a3[1] = q[1] * K + live + bob
      a3[2] = -q[2] * K
      if (name === 'wave') {
        const q = s.beat + Math.PI * k * 0.51
        a3[0] += sg * 0.082 * Math.sin(q)
        a3[1] += 0.19 * Math.cos(q)
        a3[2] -= 0.085 * Math.sin(0.74 * q)
      } else if (name === 'pole' || name === 'steer') {
        a3[2] += (name === 'pole' ? 0.052 : 0.125) * Math.sin(s.beat)
        a3[1] += 0.056 * Math.cos(s.beat)
      } else if (name === 'hold') {
        // Both wrists follow a single object frame. The shoulder widths in
        // the anthropometric rig already vary with the individual.
        a3[0] = sg * (q[0] - 0.392 * palmSize) - J[a][0]
        a3[1] = -0.214 * K + (s.lift || 0) + gripY + (J[7][1] + J[11][1]) * 0.5 - J[a][1]
        a3[2] = -0.357 * K + 0.41 * (s.lift || 0) + gripZ + (J[7][2] + J[11][2]) * 0.5 - J[a][2]
      }
      if (tk) {
        const beat = sm(-0.4, 0.5, Math.sin(t * 0.8 + sd * 2 + k * 0.7))
        a3[0] += sg * (0.05 + 0.1 * Math.sin(t * 2.1 + sd * 5) * beat)
        a3[1] += 0.1 * Math.sin(t * 2.6 + sd + k * 0.9) * beat - 0.05 * (1 - beat)
        a3[2] += 0.06 * Math.sin(t * 1.3 + k)
      }
      const x = a3[0],
        y = a3[1],
        z = a3[2],
        p = P[a]
      a3[0] = p[0] + C[0] * x + C[1] * y + C[2] * z
      a3[1] = p[1] + C[3] * x + C[4] * y + C[5] * z
      a3[2] = p[2] + C[6] * x + C[7] * y + C[8] * z
      b3[0] = sg * hold.e[0]
      b3[1] = hold.e[1]
      b3[2] = -hold.e[2]
      const L1 = dist(J, a, f),
        L2 = dist(J, f, h)
      reach(a, a3, L1, L2, b3)
      limbN(J, a, f, c3, C, R[a])
      child(a, f, J)
      // forearm: palm side follows what is held
      const n = hold.n
      b3[0] = sg * n[0]
      b3[1] = n[1]
      b3[2] = -n[2]
      const wn = C,
        bx = wn[0] * b3[0] + wn[2] * b3[2],
        bz = wn[6] * b3[0] + wn[8] * b3[2]
      b3[0] = bx
      b3[2] = bz
      dir(J, f, h, t3v)
      palm[0] = -sg
      palm[1] = 0
      palm[2] = 0
      const dx = d3[0],
        dy = d3[1],
        dz = d3[2]
      turnTo(t3v, palm, d3, b3, t1)
      limbN(J, f, h, d3, R[a], t2)
      blend(t2, t1, 0.62, R[f])
      // Correct the small swing introduced when interpolating palm twist.
      limbN(J, f, h, d3, R[f], t2)
      set(R[f], t2)
      child(f, h, J)
      const q2 = hold.f
      d3[0] = mix(dx, sg * q2[0] * 0.3, 0.45)
      d3[1] = mix(dy, q2[1] * 0.3, 0.45)
      d3[2] = mix(dz, -q2[2] * 0.3, 0.45)
      if (name === 'hold') {
        d3[0] = sg * (q2[0] + 2.77 * palmSize)
        d3[1] = q2[1] + 4.69 * palmSize
        d3[2] = -q2[2]
        b3[0] = sg * n[0]
        b3[1] = n[1]
        b3[2] = -n[2]
        turnTo(t3v, palm, d3, b3, t1)
        mul(C, t1, R[h])
      } else turnTo(t3v, palm, d3, b3, R[h])
    }
    if (part) {
      blend(K1, R[a], own, R[a])
      blend(K2, R[f], own, R[f])
      blend(K3, R[h], own, R[h])
      child(a, f, J)
      child(f, h, J)
    }
  }
  // Socket 22 shares the chest frame with the hands. Socket 23 is kept
  // for a second object. Both are expressed from the actor origin.
  for (let j = 0; j < 2; j++) {
    const C = R[3],
      target = P[22 + j]
    set(R[22 + j], C)
    for (let k = 0; k < 3; k++)
      target[k] = (P[9][k] + P[13][k]) * 0.5 - C[k * 3 + 1] * gripY - C[k * 3 + 2] * gripZ
  }
  // fingers close about the line of the knuckles
  for (let k = 0; k < 2; k++) {
    const h = k ? 13 : 9,
      a = 24 + k * 2,
      F = b.fing?.[k],
      name = k ? s.R : s.L
    if (!F) {
      set(R[a], R[h])
      set(R[a + 1], R[h])
      P[a].set(P[h])
      P[a + 1].set(P[h])
      continue
    }
    const g = GRIP[name],
      sip = Math.sin(t * 0.5 + sd * 5 + k * 2) * 0.04,
      c1 = (g ? g[0] : 0.116 + 0.074 * hash1(sd + 21 + k)) + (g ? 0 : sip),
      c2 = g ? g[1] : 0.167 + 0.148 * hash1(sd + 23 + k)
    spin(F[2], c1, t1)
    mul(R[h], t1, R[a])
    joint(h, a, F[0], J[h])
    spin(F[2], c2, t1)
    mul(R[a], t1, R[a + 1])
    joint(a, a + 1, F[1], F[0])
  }
  for (let k = 0; k < 2; k++) {
    const e = 28 + k,
      c = b.eyes?.[k]
    if (!c) {
      set(R[e], R[5])
      P[e].set(P[5])
      continue
    }
    euler(s.eyeUp || 0, s.eye || 0, 0, t1)
    mul(R[5], t1, R[e])
    joint(5, e, c, J[5])
  }
  write(b, out)
  // The two scarf ends turn with the shoulders and hang from the elbows.
  // They swing a little on a step without inheriting forearm pitch.
  for (let j = 0; j < 2; j++) {
    const e = j ? 12 : 8,
      i = (30 + j) * 12,
      side = j ? 1 : -1
    const stream = (0.073 * go + 0.017) * Math.sin(t * (go * 2.2 + 2.3) + j * 2.9 + sd * 5)
    euler(stream - 0.11 * go, Math.atan2(R[3][2], R[3][8]), side * (0.023 + stream * 0.38), t1)
    for (let k = 0; k < 3; k++) {
      let d = P[e][k]
      for (let q = 0; q < 3; q++) {
        out[i + k * 4 + q] = t1[k * 3 + q]
        d -= t1[k * 3 + q] * J[e][q]
      }
      out[i + 4 * k + 3] = d
    }
  }
  // Gravity keeps the hem below the hips. It is drawn by the shins
  // without inheriting their rotation or the toe roll.
  for (let j = 0; j < 2; j++) {
    const e = j ? 20 : 16,
      i = (32 + j) * 12
    for (let k = 0; k < 3; k++) {
      for (let q = 0; q < 3; q++) out[i + 4 * k + q] = +(q === k)
      const foot = P[e][k] - J[e][k],
        knee = P[e - 1][k] - J[e - 1][k]
      out[i + 4 * k + 3] = s.mount
        ? k === 0
          ? j
            ? 0.212
            : -0.212
          : k === 1
            ? 0.728
            : -0.081
        : k === 1
          ? Math.max(0, foot) * 0.28
          : k === 0
            ? 0.36 * foot + 0.21 * knee
            : 0.297 * foot + 0.15 * knee
    }
  }
}
/** The finished bones as 12 numbers each. */
const write = (b, out) => {
  const J = b.J
  for (let i = 0; i < NB; i++) {
    const m = R[i],
      p = P[i],
      j =
        i < 22
          ? J[i]
          : i > 27
            ? b.eyes?.[i - 28] || J[5]
            : i > 23 && b.fing
              ? b.fing[i > 25 ? 1 : 0][i & 1]
              : i > 23
                ? J[i > 25 ? 13 : 9]
                : zero,
      o = i * 12
    for (let r = 0; r < 3; r++) {
      const x = m[r * 3],
        y = m[r * 3 + 1],
        z = m[r * 3 + 2]
      out[o + r * 4] = x
      out[o + r * 4 + 1] = y
      out[o + r * 4 + 2] = z
      out[o + r * 4 + 3] = p[r] - (x * j[0] + y * j[1] + z * j[2])
    }
  }
}
// Unoccupied arms stay clear of the robe and counter-swing with the legs.
const loose = (J, k, a, f, h, sw, go, idle, sd) => {
  const sg = k ? 1 : -1,
    fw = Math.max(0, -sw),
    out = hash1(sd + 31 + k)
  euler(-sw * 0.4 - 0.02 * go, 0, sg * (0.036 + 0.028 * idle * out), t1)
  mul(R[3], t1, R[a])
  child(a, f, J)
  euler(0.13 + 0.1 * out + fw * 0.32, sg * (0.115 + 0.08 * out), 0, t1)
  mul(R[a], t1, R[f])
  child(f, h, J)
  euler(0.06 - sw * 0.1, sg * 0.14, 0, t1)
  mul(R[f], t1, R[h])
}
/** Turn by a about the unit axis u. */
const spin = (u, a, o) => {
  const c = Math.cos(a),
    s = Math.sin(a),
    t = 1 - c,
    x = u[0],
    y = u[1],
    z = u[2]
  o[0] = t * x * x + c
  o[1] = t * x * y - s * z
  o[2] = t * x * z + s * y
  o[3] = t * x * y + s * z
  o[4] = t * y * y + c
  o[5] = t * y * z - s * x
  o[6] = t * x * z - s * y
  o[7] = t * y * z + s * x
  o[8] = t * z * z + c
}
/** Place of joint c (at rest at a) on bone r (whose own joint is at rest at b). */
const joint = (r, c, a, b) => {
  const p = P[r],
    m = R[r],
    q = P[c],
    x = a[0] - b[0],
    y = a[1] - b[1],
    z = a[2] - b[2]
  q[0] = p[0] + m[0] * x + m[1] * y + m[2] * z
  q[1] = p[1] + m[3] * x + m[4] * y + m[5] * z
  q[2] = p[2] + m[6] * x + m[7] * y + m[8] * z
}
const zero = [0, 0, 0],
  foot = [{}, {}],
  t3v = new Float64Array(3),
  palm = new Float64Array(3),
  hash1 = (x) => {
    const q = Math.sin(x * 127.1) * 43758.5453
    return q - Math.floor(q)
  }
const set = (a, b) => {
    for (let i = 0; i < 9; i++) a[i] = b[i]
  },
  dist = (J, a, b) => Math.hypot(J[a][0] - J[b][0], J[a][1] - J[b][1], J[a][2] - J[b][2]),
  dir = (J, a, b, o) => {
    o[0] = J[b][0] - J[a][0]
    o[1] = J[b][1] - J[a][1]
    o[2] = J[b][2] - J[a][2]
    return norm(o)
  },
  softMin = (a, b, k) => {
    const h = Math.max(k - Math.abs(a - b), 0) / k
    return Math.min(a, b) - h * h * k * 0.25
  }
const X = [1, 0, 0],
  v1 = new Float64Array(3),
  v2 = new Float64Array(3)
const limb = (J, a, b, d, o) => {
  dir(J, a, b, v1)
  turnTo(v1, X, d, X, o)
} // legs keep their side axis
const limbN = (J, a, b, d, C, o) => {
  // swing from where the parent would carry it, without extra twist
  dir(J, a, b, v1)
  const x = C[0] * v1[0] + C[1] * v1[1] + C[2] * v1[2],
    y = C[3] * v1[0] + C[4] * v1[1] + C[5] * v1[2],
    z = C[6] * v1[0] + C[7] * v1[1] + C[8] * v1[2],
    k = 1 / (Math.hypot(d[0], d[1], d[2]) || 1),
    u = d[0] * k,
    v = d[1] * k,
    w = d[2] * k
  let cx = y * w - z * v,
    cy = z * u - x * w,
    cz = x * v - y * u
  const c = x * u + y * v + z * w,
    q = 1 / (1 + Math.max(-0.98, c))
  t3[0] = c + cx * cx * q
  t3[1] = cx * cy * q - cz
  t3[2] = cx * cz * q + cy
  t3[3] = cy * cx * q + cz
  t3[4] = c + cy * cy * q
  t3[5] = cy * cz * q - cx
  t3[6] = cz * cx * q - cy
  t3[7] = cz * cy * q + cx
  t3[8] = c + cz * cz * q
  mul(t3, C, o)
}
const blend = (a, b, t, o) => {
  for (let i = 0; i < 3; i++) {
    v1[i] = mix(a[i * 3], b[i * 3], t)
    v2[i] = mix(a[i * 3 + 1], b[i * 3 + 1], t)
  }
  norm(v1)
  const q = v1[0] * v2[0] + v1[1] * v2[1] + v1[2] * v2[2]
  for (let i = 0; i < 3; i++) v2[i] -= v1[i] * q
  norm(v2)
  for (let i = 0; i < 3; i++) {
    const j = (i + 1) % 3,
      k = (i + 2) % 3
    o[i * 3] = v1[i]
    o[i * 3 + 1] = v2[i]
    o[i * 3 + 2] = v1[j] * v2[k] - v1[k] * v2[j]
  }
  return o
}
/** Length of two steps at a speed, metres. The walk cycle must advance by v * dt / stride for feet to stay put. */
export const stride = (v, H = 1.75, gait = 1) =>
  (((v > 2.1 ? 0.5 + v * 0.55 : 1.36 * Math.sqrt(Math.max(0.05, v) / 1.32)) * H) / 1.75) * gait
