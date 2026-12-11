import type { LngLat, TransportMode } from '../types'
import { mercX, mercY, unmercX, unmercY, unwrapLng } from '../lib/geo'
import type { Camera, LabelTrack, LegTrack, Timeline } from './timeline'
import { clamp01, easeInOutCubic, easeOutCubic, lerp, ramp, window01 } from './easing'

export interface FrameState {
  t: number
  camera: Camera
  /** Drawn fraction (by length) of every leg, 0..1. */
  legProgress: number[]
  vehicle: null | {
    mode: TransportMode
    pos: LngLat
    /** Points slightly behind / ahead along the route, for the heading. */
    behind: LngLat
    ahead: LngLat
    lift: number
    opacity: number
  }
  /** `pin` = dot visibility (stays once reached), `appear` = name visibility. */
  labels: { track: LabelTrack; pin: number; appear: number; highlight: number }[]
  /** "+485 km" shown under the destination on arrival. */
  legDistance: null | { lngLat: LngLat; km: number; appear: number }
  photos: { src: string; lngLat: LngLat; name: string; appear: number; side: 1 | -1 }[]
  counter: null | { km: number; countries: number; opacity: number; pulse: number }
  endCard: null | { appear: number }
  /** Country code → highlight amount 0..1. */
  countries: Record<string, number>
}

/** Position at distance `d` km along a leg. */
export function pointAt(leg: LegTrack, d: number): LngLat {
  const { coords, cum, lengthKm } = leg
  if (d <= 0 || coords.length < 2) return coords[0]
  if (d >= lengthKm) return coords[coords.length - 1]
  let lo = 0, hi = cum.length - 1
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1
    if (cum[mid] <= d) lo = mid
    else hi = mid
  }
  const seg = cum[hi] - cum[lo] || 1
  const f = (d - cum[lo]) / seg
  const a = coords[lo], b = coords[hi]
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]
}

/** Camera while travelling a leg at eased progress `s` (0..1). */
function travelCamera(leg: LegTrack, s: number, vehicle: LngLat, pitch: number): Camera {
  // Center: blend between the vehicle and the straight chord → keeps the vehicle
  // in view while ironing out road wiggles and arc bulges.
  const cx = lerp(leg.m0[0], leg.m1[0], s)
  const cy = lerp(leg.m0[1], leg.m1[1], s)
  const vx = mercX(unwrapLng(vehicle[0], unmercX(cx))), vy = mercY(vehicle[1])
  const w = 0.6
  let fx = lerp(cx, vx, w), fy = lerp(cy, vy, w)
  // While zoomed out on a long leg, drift towards the middle of the whole leg so
  // that start and destination are both in frame.
  const k = clamp01(leg.bump / 1.5) * Math.sin(Math.PI * s)
  fx = lerp(fx, leg.mc[0], k)
  fy = lerp(fy, leg.mc[1], k)
  const center: LngLat = [unmercX(fx), unmercY(fy)]
  // Zoom: lerp between stop zooms, minus a smooth "hop" so both ends are visible mid-way.
  const zoom = lerp(leg.z0, leg.z1, s) - leg.bump * Math.sin(Math.PI * s)
  // Tilt eases off a little while zoomed far out.
  const p = pitch * (1 - 0.5 * clamp01(leg.bump / 3) * Math.sin(Math.PI * s))
  return { center, zoom, pitch: p, bearing: 0 }
}

function lerpCamera(a: Camera, b: Camera, s: number): Camera {
  const blng = unwrapLng(b.center[0], a.center[0])
  const x = lerp(mercX(a.center[0]), mercX(blng), s)
  const y = lerp(mercY(a.center[1]), mercY(b.center[1]), s)
  return {
    center: [unmercX(x), unmercY(y)],
    zoom: lerp(a.zoom, b.zoom, s),
    pitch: lerp(a.pitch, b.pitch, s),
    bearing: 0,
    padTop: lerp(a.padTop ?? 0, b.padTop ?? 0, s),
  }
}

const stopCamera = (tl: Timeline, i: number): Camera => {
  const s = tl.stops[i].stop
  return { center: [s.lng, s.lat], zoom: tl.stops[i].zoom, pitch: tl.pitch, bearing: 0 }
}

/**
 * Pure function: everything that is visible at time `t` (ms).
 * Used by both the live preview and the frame-by-frame exporter.
 */
export function renderStateAt(tl: Timeline, tRaw: number): FrameState {
  const t = Math.max(0, Math.min(tRaw, tl.duration))
  const { legs } = tl

  // --- Camera -----------------------------------------------------------------
  let camera: Camera
  let vehicle: FrameState['vehicle'] = null
  const legProgress = legs.map((l) => (t >= l.tEnd ? 1 : t <= l.tStart ? 0 : easeInOutCubic((t - l.tStart) / (l.tEnd - l.tStart))))

  if (!tl.stops.length) {
    camera = tl.startCamera
  } else if (t < tl.introEnd) {
    // Opening: a gentle push-in onto the first stop.
    const s = easeOutCubic(ramp(t, 0, tl.introEnd))
    const from = { ...tl.startCamera, zoom: tl.startCamera.zoom - 1.4, pitch: 0 }
    camera = lerpCamera(from, tl.startCamera, s)
  } else if (t >= tl.outroStart) {
    const s = easeInOutCubic(ramp(t, tl.outroStart, tl.outroEnd))
    const last = stopCamera(tl, tl.stops.length - 1)
    camera = lerpCamera(last, tl.overview, s)
    // Zoom out a bit faster than we pan, which reads more natural.
    camera.zoom = lerp(last.zoom, tl.overview.zoom, easeInOutCubic(ramp(t, tl.outroStart, tl.outroEnd - 400)))
  } else {
    const active = legs.find((l) => t >= l.tStart && t < l.tEnd)
    if (active) {
      const s = easeInOutCubic((t - active.tStart) / (active.tEnd - active.tStart))
      const pos = pointAt(active, s * active.lengthKm)
      camera = travelCamera(active, s, pos, tl.pitch)
    } else {
      // Holding at a stop: the last stop whose arrival has passed.
      let i = 0
      for (let k = 0; k < tl.stops.length; k++) if (tl.stops[k].arriveT <= t) i = k
      camera = stopCamera(tl, i)
    }
  }

  // --- Vehicle ----------------------------------------------------------------
  for (const leg of legs) {
    if (leg.tEnd - leg.tStart <= 0) continue
    const fadeIn = ramp(t, leg.tStart - 450, leg.tStart)
    const fadeOut = 1 - ramp(t, leg.tEnd + 200, leg.tEnd + 650)
    const opacity = Math.min(fadeIn, fadeOut)
    if (opacity <= 0) continue
    const s = legProgress[leg.index]
    const d = s * leg.lengthKm
    const win = Math.max(leg.lengthKm * 0.012, 0.05)
    const lift = leg.mode === 'plane' ? Math.sin(Math.PI * s) * leg.altitude : 0
    vehicle = {
      mode: leg.mode,
      pos: pointAt(leg, d),
      behind: pointAt(leg, d - win),
      ahead: pointAt(leg, d + win),
      lift,
      opacity: easeOutCubic(opacity),
    }
    break
  }

  // --- Labels -----------------------------------------------------------------
  const showAllAtEnd = tl.showAllNamesAtEnd
  const endNames = showAllAtEnd ? ramp(t, tl.outroStart + 900, tl.outroStart + 1700) : 0
  const labels = tl.labels
    .map((track) => {
      const pin = ramp(t, track.revealT, track.revealT + 550)
      let appear = endNames
      for (const [a, b] of track.visible) appear = Math.max(appear, window01(t, a, b, 550, 600))
      let highlight = 0
      for (const [a, b] of track.active) highlight = Math.max(highlight, window01(t, a, b, 380, 450))
      return { track, pin, appear, highlight }
    })
    .filter((l) => l.pin > 0)

  // --- Leg distance pop-up on arrival -------------------------------------------
  let legDistance: FrameState['legDistance'] = null
  for (const leg of legs) {
    if (leg.tEnd - leg.tStart <= 0) continue
    const a = window01(t, leg.tEnd + 100, leg.tEnd + 1900, 350, 450)
    if (a > 0) legDistance = { lngLat: [leg.to.lng, leg.to.lat], km: leg.countKm, appear: a }
  }

  // --- Photos -----------------------------------------------------------------
  const photos = tl.photos
    .map((p) => ({ src: p.src, lngLat: p.lngLat, name: p.name, side: p.side, appear: window01(t, p.t0, p.t1, 480, 420) }))
    .filter((p) => p.appear > 0)

  // --- Counter ----------------------------------------------------------------
  let km = 0
  for (const leg of legs) km += leg.countKm * legProgress[leg.index]
  let countries = 0
  let pulse = 0
  for (const c of tl.countryTimes) {
    if (t >= c.t) {
      countries++
      pulse = Math.max(pulse, 1 - ramp(t, c.t, c.t + 600))
    }
  }
  const counterOpacity = Math.min(ramp(t, 300, 900), 1 - ramp(t, tl.outroStart + 1200, tl.outroStart + 1700))
  const counter = counterOpacity > 0 ? { km, countries, opacity: counterOpacity, pulse } : null

  // --- End card ---------------------------------------------------------------
  const endAppear = ramp(t, tl.outroStart + 1700, tl.outroStart + 2600)
  const endCard = endAppear > 0 ? { appear: endAppear } : null

  // --- Countries --------------------------------------------------------------
  const countryState: Record<string, number> = {}
  for (const c of tl.countryTimes) countryState[c.code] = ramp(t, c.t, c.t + 700)

  return { t, camera, legProgress, vehicle, labels, legDistance, photos, counter, endCard, countries: countryState }
}
