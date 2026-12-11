import { useEffect, useMemo, useState } from 'react'
import type { LegGeometry, LngLat, Project } from '../types'
import { distanceKm, geometryForMode } from '../lib/geo'
import { ROAD_MODES } from '../lib/modes'
import { fetchRoute, getCachedRoute, routeCacheKey } from '../lib/routing'
import { legKey, legMode } from './project'

/**
 * Resolves the drawable geometry of every leg. Plane/train/boat are computed
 * synchronously; road modes are fetched from OSRM (straight line while loading
 * or when the request fails).
 */
export function useLegGeometries(project: Project): LegGeometry[] {
  const { stops, legs: legConfigs } = project

  const legs = useMemo(() => {
    const out: (LegGeometry & { routeKey?: string; a: LngLat; b: LngLat })[] = []
    for (let i = 0; i < stops.length - 1; i++) {
      const from = stops[i], to = stops[i + 1]
      const a: LngLat = [from.lng, from.lat]
      const b: LngLat = [to.lng, to.lat]
      const mode = legMode({ ...project, legs: legConfigs }, from, to)
      const base = { key: legKey(from.id, to.id), fromId: from.id, toId: to.id, mode, distanceKm: distanceKm(a, b), a, b }
      if (ROAD_MODES.includes(mode)) {
        const cached = getCachedRoute(mode, a, b)
        out.push(cached
          ? { ...base, coords: cached, status: 'ready' }
          : { ...base, coords: geometryForMode(mode, a, b), status: 'loading', routeKey: routeCacheKey(mode, a, b) })
      } else {
        out.push({ ...base, coords: geometryForMode(mode, a, b), status: 'ready' })
      }
    }
    return out
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stops, legConfigs])

  // Bumped whenever a route arrives so the cache is re-read.
  const [tick, setTick] = useState(0)
  const resolved = useMemo(() => legs.map((l) => {
    if (l.status !== 'loading') return l
    const cached = getCachedRoute(l.mode, l.a, l.b)
    return cached ? { ...l, coords: cached, status: 'ready' as const } : l
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [legs, tick])

  const [failed, setFailed] = useState<Set<string>>(() => new Set())

  useEffect(() => {
    let alive = true
    for (const l of legs) {
      if (l.status !== 'loading' || !l.routeKey) continue
      fetchRoute(l.mode, l.a, l.b).then((r) => {
        if (!alive) return
        if (r) setTick((t) => t + 1)
        else setFailed((s) => new Set(s).add(l.routeKey!))
      })
    }
    return () => {
      alive = false
    }
  }, [legs])

  return useMemo(
    () =>
      resolved.map(({ routeKey, a: _a, b: _b, ...l }) =>
        l.status === 'loading' && routeKey && failed.has(routeKey) ? { ...l, status: 'fallback' as const } : l,
      ),
    [resolved, failed],
  )
}
