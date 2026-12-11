import { distance as turfDistance } from '@turf/turf'
import type { LegGeometry, LngLat, Project, Stop, TransportMode } from '../types'
import { mercX, mercY, unwrapLng } from '../lib/geo'
import { clamp } from './easing'

/** Composition size in CSS px. The export is rendered at 2× this size. */
export const DESIGN_SIZE = {
  '9:16': { w: 540, h: 960 },
  '16:9': { w: 960, h: 540 },
  '1:1': { w: 540, h: 540 },
} as const
export const EXPORT_SCALE = 2

export interface Camera {
  center: LngLat
  zoom: number
  pitch: number
  bearing: number
  /** Extra top padding in px (shifts the focus down, e.g. under the end card). */
  padTop?: number
}

export interface LegTrack {
  index: number
  from: Stop
  to: Stop
  mode: TransportMode
  coords: LngLat[]
  /** Cumulative length along coords in km. */
  cum: number[]
  lengthKm: number
  /** Distance used for the km counter. */
  countKm: number
  tStart: number
  tEnd: number
  z0: number
  z1: number
  zMid: number
  bump: number
  /** Chord endpoints in Mercator units (for camera smoothing). */
  m0: [number, number]
  m1: [number, number]
  /** Center of the leg's bounding box (Mercator). */
  mc: [number, number]
  /** Plane altitude amount 0..1 (bigger for long flights). */
  altitude: number
}

export interface LabelTrack {
  key: string
  lngLat: LngLat
  name: string
  countryCode?: string
  date?: string
  revealT: number
  /** Intervals during which this place is the "current" stop. */
  active: [number, number][]
  /** Intervals during which the name is shown (only around the legs that touch it). */
  visible: [number, number][]
  /** +1 = label to the right of the pin, -1 = left. */
  side: 1 | -1
}

export interface PhotoTrack {
  src: string
  lngLat: LngLat
  name: string
  t0: number
  t1: number
  side: 1 | -1
}

export interface StopTiming {
  stop: Stop
  arriveT: number
  departT: number
  zoom: number
}

export interface Timeline {
  design: { w: number; h: number }
  duration: number
  introEnd: number
  outroStart: number
  outroEnd: number
  legs: LegTrack[]
  stops: StopTiming[]
  labels: LabelTrack[]
  photos: PhotoTrack[]
  /** Country code → time it was reached. */
  countryTimes: { code: string; t: number }[]
  overview: Camera
  startCamera: Camera
  pitch: number
  totalKm: number
  stopCount: number
  countryCount: number
  showAllNamesAtEnd: boolean
}

const WORLD = 512

/** Zoom level that fits a Mercator bbox into a viewport (MapLibre: 512px world at z0). */
export function fitZoom(minX: number, minY: number, maxX: number, maxY: number, w: number, h: number, pad: number) {
  const dx = Math.max(maxX - minX, 1e-7)
  const dy = Math.max(maxY - minY, 1e-7)
  const z = Math.log2(Math.min((w - 2 * pad) / (dx * WORLD), (h - 2 * pad) / (dy * WORLD)))
  return z
}

function bboxMerc(points: LngLat[]) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
  let ref = points[0]?.[0] ?? 0
  for (const [lng0, lat] of points) {
    const lng = unwrapLng(lng0, ref)
    ref = lng
    const x = mercX(lng), y = mercY(lat)
    if (x < minX) minX = x
    if (x > maxX) maxX = x
    if (y < minY) minY = y
    if (y > maxY) maxY = y
  }
  return { minX, minY, maxX, maxY }
}

/** Travel time per leg, before the global speed factor. */
export function travelDuration(km: number, mode: TransportMode) {
  const base = 1000 + 520 * Math.log(1 + km / 120)
  return clamp(base, mode === 'plane' ? 1600 : 1000, 3200)
}

const placeKey = (s: Stop) => `${s.lng.toFixed(3)},${s.lat.toFixed(3)}`

export function buildTimeline(project: Project, legGeoms: LegGeometry[]): Timeline {
  const design = DESIGN_SIZE[project.export.aspect]
  const { speed, pitch, showPhotos } = project.animation
  const sp = clamp(speed, 0.25, 4)
  const holdScale = 1 / Math.sqrt(sp)
  const pad = Math.min(design.w, design.h) * 0.16
  const stops = project.stops

  // --- Leg geometry metrics --------------------------------------------------
  const legGeo = legGeoms.map((g) => {
    const coords = g.coords
    const cum = [0]
    for (let i = 1; i < coords.length; i++) cum.push(cum[i - 1] + turfDistance(coords[i - 1], coords[i], { units: 'kilometers' }))
    const lengthKm = cum[cum.length - 1] || 0
    const b = bboxMerc(coords)
    const fit = fitZoom(b.minX, b.minY, b.maxX, b.maxY, design.w, design.h, pad)
    return { g, coords, cum, lengthKm, fit, b }
  })

  // Zoom at each stop: close enough to feel local, consistent between the legs it joins.
  const stopZoom = stops.map((_, i) => {
    const adj = [legGeo[i - 1]?.fit, legGeo[i]?.fit].filter((v): v is number => v !== undefined)
    const fit = adj.length ? Math.min(...adj) : 9
    return clamp(fit + 1.1, 4.6, 11.5)
  })

  // --- Time layout -------------------------------------------------------------
  const INTRO = 1200 * holdScale
  const ARRIVE_HOLD = 650 * holdScale
  const PHOTO_EXTRA = 1500 * holdScale
  const DEPART_LEAD = 150 * holdScale
  const OUTRO_FLY = 2600
  const OUTRO_HOLD = 3200

  const timings: StopTiming[] = []
  const legs: LegTrack[] = []
  let t = INTRO
  if (stops.length) timings.push({ stop: stops[0], arriveT: 0, departT: INTRO, zoom: stopZoom[0] })
  if (stops[0]?.photo && showPhotos) {
    t += PHOTO_EXTRA
    timings[0].departT = t
  }

  for (let i = 0; i < legGeo.length; i++) {
    const { g, coords, cum, lengthKm, fit, b: bb0 } = legGeo[i]
    const from = stops[i], to = stops[i + 1]
    if (i > 0) t += DEPART_LEAD
    const dur = lengthKm < 0.05 ? 0 : travelDuration(lengthKm, g.mode) / sp
    const tStart = t
    const tEnd = t + dur
    const z0 = stopZoom[i], z1 = stopZoom[i + 1]
    const zMid = fit - 0.1
    const bump = Math.max(0, (z0 + z1) / 2 - zMid)
    const a = coords[0], b = coords[coords.length - 1]
    legs.push({
      index: i, from, to, mode: g.mode, coords, cum, lengthKm,
      countKm: g.mode === 'plane' ? g.distanceKm : lengthKm,
      tStart, tEnd, z0, z1, zMid, bump,
      m0: [mercX(a[0]), mercY(a[1])],
      m1: [mercX(b[0]), mercY(b[1])],
      mc: [(bb0.minX + bb0.maxX) / 2, (bb0.minY + bb0.maxY) / 2],
      altitude: clamp(g.distanceKm / 2500, 0.35, 1),
    })
    t = tEnd
    const arriveT = t
    t += ARRIVE_HOLD
    if (to.photo && showPhotos) t += PHOTO_EXTRA
    timings.push({ stop: to, arriveT, departT: t, zoom: z1 })
  }

  const outroStart = t
  const outroEnd = outroStart + OUTRO_FLY
  const duration = outroEnd + OUTRO_HOLD

  // --- Labels (one per unique place) -------------------------------------------
  const labelMap = new Map<string, LabelTrack>()
  timings.forEach((tm, i) => {
    const s = tm.stop
    const key = placeKey(s)
    // Reveal destination labels as soon as the leg towards them starts.
    const revealT = i === 0 ? 250 : (legs[i - 1]?.tStart ?? tm.arriveT) + 150
    const activeEnd = i === timings.length - 1 ? outroStart + 600 : tm.departT + 300
    // The name stays until the vehicle is well on its way to the next stop, then fades.
    const next = legs[i]
    const visibleEnd = next ? next.tStart + Math.max(500, (next.tEnd - next.tStart) * 0.55) : outroStart + 900
    let l = labelMap.get(key)
    if (!l) {
      l = { key, lngLat: [s.lng, s.lat], name: s.name, countryCode: s.countryCode, date: s.date, revealT, active: [], visible: [], side: 1 }
      labelMap.set(key, l)
    }
    l.active.push([i === 0 ? 250 : tm.arriveT, activeEnd])
    l.visible.push([revealT, visibleEnd])
    if (i > 0 && s.date) l.date = s.date
  })

  // Put each label on the side facing away from its neighbours (avoids covering the route).
  for (const l of labelMap.values()) {
    let dx = 0
    stops.forEach((s, i) => {
      if (placeKey(s) !== l.key) return
      for (const n of [stops[i - 1], stops[i + 1]]) {
        if (!n || placeKey(n) === l.key) continue
        const ddx = mercX(unwrapLng(n.lng, s.lng)) - mercX(s.lng)
        const ddy = mercY(n.lat) - mercY(s.lat)
        dx += ddx / (Math.hypot(ddx, ddy) || 1)
      }
    })
    l.side = dx > 0.2 ? -1 : 1
  }

  // --- Photos ------------------------------------------------------------------
  const photos: PhotoTrack[] = []
  if (showPhotos) {
    timings.forEach((tm) => {
      if (!tm.stop.photo) return
      const l = labelMap.get(placeKey(tm.stop))
      const t0 = tm.arriveT + 250 * holdScale
      photos.push({ src: tm.stop.photo, lngLat: [tm.stop.lng, tm.stop.lat], name: tm.stop.name, t0, t1: t0 + PHOTO_EXTRA + 400 * holdScale, side: (l ? -l.side : 1) as 1 | -1 })
    })
  }

  // --- Countries ---------------------------------------------------------------
  const countryTimes: { code: string; t: number }[] = []
  const seen = new Set<string>()
  timings.forEach((tm) => {
    const c = tm.stop.countryCode
    if (c && !seen.has(c)) {
      seen.add(c)
      countryTimes.push({ code: c, t: tm.arriveT })
    }
  })

  // --- Cameras -----------------------------------------------------------------
  const all: LngLat[] = [...stops.map((s) => [s.lng, s.lat] as LngLat), ...legs.flatMap((l) => l.coords.filter((_, i) => i % 4 === 0))]
  const bb = all.length ? bboxMerc(all) : { minX: 0.45, minY: 0.3, maxX: 0.55, maxY: 0.4 }
  // Leave horizontal room for labels and the top for the end card.
  const ovFit = fitZoom(bb.minX, bb.minY, bb.maxX, bb.maxY, design.w * 0.8, design.h * 0.68, Math.min(design.w, design.h) * 0.06)
  // On the globe, zooming out further than ~1.1 only makes the planet smaller.
  const ovZoom = clamp(ovFit, 1.1, 10)
  let ovCenter: LngLat = [((bb.minX + bb.maxX) / 2 - 0.5) * 360, unmercLat((bb.minY + bb.maxY) / 2)]
  if (bb.maxX - bb.minX > 1 / 3 && stops.length) {
    // World-spanning trips: look at the globe from the spherical centroid of all stops.
    let x = 0, y = 0, z = 0
    for (const st of stops) {
      const la = (st.lat * Math.PI) / 180, lo = (st.lng * Math.PI) / 180
      x += Math.cos(la) * Math.cos(lo)
      y += Math.cos(la) * Math.sin(lo)
      z += Math.sin(la)
    }
    ovCenter = [(Math.atan2(y, x) * 180) / Math.PI, (Math.atan2(z, Math.hypot(x, y)) * 180) / Math.PI]
  }
  // Leave room for the end card at the top.
  const overview: Camera = { center: ovCenter, zoom: ovZoom, pitch: 0, bearing: 0, padTop: design.h * 0.22 }
  const first = stops[0]
  const startCamera: Camera = first
    ? { center: [first.lng, first.lat], zoom: stopZoom[0], pitch, bearing: 0 }
    : { center: [8.5, 47.3], zoom: 3, pitch: 0, bearing: 0 }

  return {
    design,
    duration: stops.length ? duration : 0,
    introEnd: INTRO,
    outroStart,
    outroEnd,
    legs,
    stops: timings,
    labels: [...labelMap.values()],
    photos,
    countryTimes,
    overview,
    startCamera,
    pitch,
    totalKm: legs.reduce((s, l) => s + l.countKm, 0),
    stopCount: labelMap.size,
    countryCount: countryTimes.length,
    showAllNamesAtEnd: project.animation.namesAtEnd,
  }
}

function unmercLat(y: number) {
  const n = Math.PI - 2 * Math.PI * y
  return (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)))
}

