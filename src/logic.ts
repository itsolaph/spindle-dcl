export interface Vec2 {
  x: number
  z: number
}

export interface LegTarget {
  id: number
  x: number
  z: number
  bound: boolean
}

export const ARENA_CENTER: Vec2 = { x: 32, z: 32 }
export const ARENA_RADIUS = 26.5
export const LEG_ORBIT_RADIUS = 11.2
export const TRAIL_MIN_STEP = 0.75
export const TRAIL_MAX_POINTS = 72
export const LOOP_SNAP_RADIUS = 1.65
export const LOOP_MIN_INDEX_GAP = 7
export const WRAP_BIND_RADIANS = Math.PI * 1.78 // ~320 deg around a leg also binds cleanly
export const WRAP_MAX_RADIUS = 9.5

export function dist2D(a: Vec2, b: Vec2): number {
  const dx = a.x - b.x
  const dz = a.z - b.z
  return Math.sqrt(dx * dx + dz * dz)
}

/**
 * Standard 2D winding number test for point `p` inside closed polygon `poly`.
 * Non-zero means strictly inside.
 */
export function windingNumber(poly: Vec2[], p: Vec2): number {
  let wn = 0
  const n = poly.length
  if (n < 3) return 0
  for (let i = 0; i < n; i++) {
    const a = poly[i]
    const b = poly[(i + 1) % n]
    if (a.z <= p.z) {
      if (b.z > p.z && cross2D(a, b, p) > 0) wn++
    } else {
      if (b.z <= p.z && cross2D(a, b, p) < 0) wn--
    }
  }
  return wn
}

function cross2D(a: Vec2, b: Vec2, p: Vec2): number {
  return (b.x - a.x) * (p.z - a.z) - (p.x - a.x) * (b.z - a.z)
}

function segmentsIntersect(a: Vec2, b: Vec2, c: Vec2, d: Vec2): boolean {
  const d1 = cross2D(c, d, a)
  const d2 = cross2D(c, d, b)
  const d3 = cross2D(a, b, c)
  const d4 = cross2D(a, b, d)
  return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))
}

/**
 * Computes the continuous angular wrap (in radians, absolute value) of the
 * contiguous suffix of `trail` that stays within `WRAP_MAX_RADIUS` of `leg`.
 */
export function computeLegWrapRadians(trail: Vec2[], leg: Vec2): number {
  if (trail.length < 3) return 0
  // Walk backwards while points are reasonably close to this leg
  let start = trail.length - 1
  while (start > 0 && dist2D(trail[start], leg) <= WRAP_MAX_RADIUS) {
    start--
  }
  if (dist2D(trail[start], leg) > WRAP_MAX_RADIUS) start++
  if (trail.length - start < 3) return 0

  let totalAngle = 0
  for (let i = start; i < trail.length - 1; i++) {
    const a1 = Math.atan2(trail[i].z - leg.z, trail[i].x - leg.x)
    const a2 = Math.atan2(trail[i + 1].z - leg.z, trail[i + 1].x - leg.x)
    let da = a2 - a1
    while (da > Math.PI) da -= Math.PI * 2
    while (da < -Math.PI) da += Math.PI * 2
    totalAngle += da
  }
  return Math.abs(totalAngle)
}

/**
 * Checks whether the player's trail has either:
 * 1) Closed a geometric loop (intersection or snap) enclosing an unbound leg, OR
 * 2) Swept >= 320 degrees continuously around an unbound leg within WRAP_MAX_RADIUS.
 * Returns the bound leg's id or -1 if none.
 */
export function detectBoundLeg(trail: Vec2[], legs: LegTarget[]): number {
  const n = trail.length
  if (n < LOOP_MIN_INDEX_GAP + 2) return -1

  // Method A: Geometric loop closure + winding number
  const lastA = trail[n - 2]
  const lastB = trail[n - 1]
  let loopStart = -1
  for (let i = n - 1 - LOOP_MIN_INDEX_GAP; i >= 0; i--) {
    if (dist2D(lastB, trail[i]) <= LOOP_SNAP_RADIUS) {
      loopStart = i
      break
    }
    if (i > 0 && segmentsIntersect(lastA, lastB, trail[i - 1], trail[i])) {
      loopStart = i
      break
    }
  }

  if (loopStart !== -1) {
    const poly = trail.slice(loopStart)
    for (const leg of legs) {
      if (leg.bound) continue
      if (windingNumber(poly, leg) !== 0) {
        return leg.id
      }
    }
  }

  // Method B: Continuous angular sweep >= 320 deg around an unbound leg
  for (const leg of legs) {
    if (leg.bound) continue
    if (computeLegWrapRadians(trail, leg) >= WRAP_BIND_RADIANS) {
      return leg.id
    }
  }

  return -1
}

/**
 * If a stomp slams at `impact` with `radius`, severs the trail at the latest
 * point hit by the stomp, returning `{ severed, remaining }`.
 */
export function severTrailByStomp(
  trail: Vec2[],
  impact: Vec2,
  radius: number
): { severed: boolean; remaining: Vec2[] } {
  let lastHitIdx = -1
  for (let i = 0; i < trail.length; i++) {
    if (dist2D(trail[i], impact) <= radius) {
      lastHitIdx = i
    }
  }
  if (lastHitIdx === -1) {
    return { severed: false, remaining: trail }
  }
  // Keep only the fresh tail after the severed segment
  return { severed: true, remaining: trail.slice(lastHitIdx + 1) }
}
