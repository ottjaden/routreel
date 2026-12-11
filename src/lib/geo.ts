import { distance as turfDistance } from '@turf/turf'
import type { LngLat, TransportMode } from '../types'
import { PLANE_THRESHOLD_KM } from './modes'

const R2D = 180 / Math.PI
const D2R = Math.PI / 180

export const distanceKm = (a: LngLat, b: LngLat) => turfDistance(a, b, { units: 'kilometers' })

export const defaultModeFor = (a: LngLat, b: LngLat): TransportMode =>
  distanceKm(a, b) > PLANE_THRESHOLD_KM ? 'plane' : 'car'

/** Shift `lng` by ±360 so it is within 180° of `ref` (keeps lines continuous across the antimeridian). */
export const unwrapLng = (lng: number, ref: number) => {
  let l = lng
  while (l - ref > 180) l -= 360
  while (l - ref < -180) l += 360
  return l
}

/** Make a whole coordinate list continuous in longitude. */
export function unwrapLine(coords: LngLat[]): LngLat[] {
  const out: LngLat[] = []
  for (let i = 0; i < coords.length; i++) {
    const [lng, lat] = coords[i]
    out.push([i === 0 ? lng : unwrapLng(lng, out[i - 1][0]), lat])
  }
  return out
}

/** Great-circle arc between two points (spherical linear interpolation). */
export function greatCircle(a: LngLat, b: LngLat, n = 160): LngLat[] {
  const [l1, p1] = [a[0] * D2R, a[1] * D2R]
  const [l2, p2] = [b[0] * D2R, b[1] * D2R]
  const v1 = [Math.cos(p1) * Math.cos(l1), Math.cos(p1) * Math.sin(l1), Math.sin(p1)]
  const v2 = [Math.cos(p2) * Math.cos(l2), Math.cos(p2) * Math.sin(l2), Math.sin(p2)]
  const dot = Math.min(1, Math.max(-1, v1[0] * v2[0] + v1[1] * v2[1] + v1[2] * v2[2]))
  const d = Math.acos(dot)
  if (d < 1e-6) return [a, b]
  const pts: LngLat[] = []
  for (let i = 0; i <= n; i++) {
    const f = i / n
    const A = Math.sin((1 - f) * d) / Math.sin(d)
    const B = Math.sin(f * d) / Math.sin(d)
    const x = A * v1[0] + B * v2[0]
    const y = A * v1[1] + B * v2[1]
    const z = A * v1[2] + B * v2[2]
    pts.push([Math.atan2(y, x) * R2D, Math.atan2(z, Math.hypot(x, y)) * R2D])
  }
  pts[0] = [a[0], a[1]]
  return unwrapLine(pts)
}

// --- Web Mercator helpers (unit square-ish, good enough for curve shaping) ---
export const mercX = (lng: number) => lng / 360 + 0.5
export const mercY = (lat: number) => {
  const s = Math.sin(Math.max(-85.05, Math.min(85.05, lat)) * D2R)
  return 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)
}
export const unmercX = (x: number) => (x - 0.5) * 360
export const unmercY = (y: number) => {
  const n = Math.PI - 2 * Math.PI * y
  return R2D * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)))
}

/** A gently curved line (quadratic Bézier in Mercator space). `bend` is relative to length. */
export function curvedLine(a: LngLat, b: LngLat, bend: number, n = 96): LngLat[] {
  const bl = unwrapLng(b[0], a[0])
  const ax = mercX(a[0]), ay = mercY(a[1])
  const bx = mercX(bl), by = mercY(b[1])
  const dx = bx - ax, dy = by - ay
  const len = Math.hypot(dx, dy)
  if (len < 1e-9) return [a, b]
  // Perpendicular (to the left of the travel direction on screen)
  const nx = dy / len, ny = -dx / len
  const cx = (ax + bx) / 2 + nx * len * bend
  const cy = (ay + by) / 2 + ny * len * bend
  const pts: LngLat[] = []
  for (let i = 0; i <= n; i++) {
    const t = i / n
    const u = 1 - t
    const x = u * u * ax + 2 * u * t * cx + t * t * bx
    const y = u * u * ay + 2 * u * t * cy + t * t * by
    pts.push([unmercX(x), unmercY(y)])
  }
  pts[0] = [a[0], a[1]]
  return pts
}

/** Straight line in Mercator space, densified. */
export function straightLine(a: LngLat, b: LngLat, n = 48): LngLat[] {
  return curvedLine(a, b, 0, n)
}

export function geometryForMode(mode: TransportMode, a: LngLat, b: LngLat): LngLat[] {
  switch (mode) {
    case 'plane':
      return greatCircle(a, b)
    case 'train':
      return curvedLine(a, b, 0.07)
    case 'boat':
      return curvedLine(a, b, 0.18)
    default:
      return straightLine(a, b)
  }
}

/**
 * Bend a line sideways (in Mercator space) by `amount` × chord length at its middle,
 * fading to zero at both ends. `refA`→`refB` defines which side is "positive",
 * so A→B and B→A legs are pushed consistently.
 */
export function bendLine(coords: LngLat[], amount: number, refA: LngLat, refB: LngLat): LngLat[] {
  if (!amount || coords.length < 2) return coords
  const ax = mercX(refA[0]), ay = mercY(refA[1])
  const bx = mercX(unwrapLng(refB[0], refA[0])), by = mercY(refB[1])
  const dx = bx - ax, dy = by - ay
  const len = Math.hypot(dx, dy)
  if (len < 1e-9) return coords
  const nx = dy / len, ny = -dx / len
  const n = coords.length - 1
  return coords.map(([lng, lat], i) => {
    const k = Math.sin((Math.PI * i) / n) * len * amount
    return [unmercX(mercX(lng) + nx * k), unmercY(mercY(lat) + ny * k)] as LngLat
  })
}
