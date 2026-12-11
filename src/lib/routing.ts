import { simplify, lineString } from '@turf/turf'
import type { LngLat, TransportMode } from '../types'
import { loadJSON, saveJSON } from './storage'
import { unwrapLine } from './geo'

const CACHE_KEY = 'routereel:routes:v1'
const PROFILE: Partial<Record<TransportMode, string>> = {
  car: 'driving',
  bus: 'driving',
  bike: 'cycling',
  walk: 'foot',
}

const memory = new Map<string, LngLat[]>(Object.entries(loadJSON<Record<string, LngLat[]>>(CACHE_KEY) ?? {}))
const inflight = new Map<string, Promise<LngLat[] | null>>()

const r5 = (n: number) => Math.round(n * 1e5) / 1e5

export const routeCacheKey = (mode: TransportMode, a: LngLat, b: LngLat) =>
  `${PROFILE[mode] ?? mode}:${r5(a[0])},${r5(a[1])};${r5(b[0])},${r5(b[1])}`

export const getCachedRoute = (mode: TransportMode, a: LngLat, b: LngLat) =>
  memory.get(routeCacheKey(mode, a, b)) ?? null

function persist() {
  // Keep the cache small: last 40 routes.
  const entries = [...memory.entries()].slice(-40)
  saveJSON(CACHE_KEY, Object.fromEntries(entries))
}

/** Fetch a road route from the public OSRM demo server. Resolves to null on failure. */
export function fetchRoute(mode: TransportMode, a: LngLat, b: LngLat): Promise<LngLat[] | null> {
  const key = routeCacheKey(mode, a, b)
  const cached = memory.get(key)
  if (cached) return Promise.resolve(cached)
  const pending = inflight.get(key)
  if (pending) return pending

  const profile = PROFILE[mode] ?? 'driving'
  const url = `https://router.project-osrm.org/route/v1/${profile}/${a[0]},${a[1]};${b[0]},${b[1]}?overview=full&geometries=geojson`
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), 12000)

  const p = fetch(url, { signal: ctrl.signal })
    .then((r) => (r.ok ? r.json() : null))
    .then((json) => {
      const coords: LngLat[] | undefined = json?.routes?.[0]?.geometry?.coordinates
      if (!coords || coords.length < 2) return null
      let line = coords
      if (line.length > 800) {
        line = simplify(lineString(line), { tolerance: 0.0008, highQuality: false }).geometry.coordinates as LngLat[]
      }
      // Snap the ends exactly onto the stops so pins and line meet.
      line = [a, ...line.slice(1, -1), b]
      line = unwrapLine(line)
      memory.set(key, line)
      persist()
      return line
    })
    .catch(() => null)
    .finally(() => {
      clearTimeout(timer)
      inflight.delete(key)
    })
  inflight.set(key, p)
  return p
}
