export interface PlaceResult {
  id: string
  name: string
  subtitle: string
  country?: string
  countryCode?: string
  lng: number
  lat: number
}

interface PhotonFeature {
  geometry: { coordinates: [number, number] }
  properties: {
    osm_id?: number
    osm_type?: string
    name?: string
    city?: string
    state?: string
    county?: string
    country?: string
    countrycode?: string
    street?: string
    housenumber?: string
    type?: string
  }
}

/** Place search via Photon (komoot). Results in English. */
export async function searchPlaces(query: string, signal?: AbortSignal): Promise<PlaceResult[]> {
  const q = query.trim()
  if (q.length < 2) return []
  const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=7&lang=en`
  let res: Response
  try {
    res = await fetch(url, { signal })
    if (!res.ok) throw new Error(`Search failed (${res.status})`)
  } catch (e) {
    if ((e as Error)?.name === 'AbortError') throw e
    // The public server occasionally hiccups: retry once.
    await new Promise((r) => setTimeout(r, 700))
    res = await fetch(url, { signal })
    if (!res.ok) throw new Error(`Search failed (${res.status})`)
  }
  const json = (await res.json()) as { features: PhotonFeature[] }
  const seen = new Set<string>()
  const out: PlaceResult[] = []
  for (const f of json.features ?? []) {
    const p = f.properties
    const name = p.name ?? (p.street ? `${p.street}${p.housenumber ? ' ' + p.housenumber : ''}` : p.city ?? p.country)
    if (!name) continue
    const parts = [p.city !== name ? p.city : undefined, p.state !== name ? p.state : undefined, p.country !== name ? p.country : undefined]
    const subtitle = parts.filter(Boolean).join(', ')
    const key = `${name}|${subtitle}`
    if (seen.has(key)) continue
    seen.add(key)
    out.push({
      id: `${p.osm_type ?? ''}${p.osm_id ?? out.length}`,
      name,
      subtitle,
      country: p.country,
      countryCode: p.countrycode?.toUpperCase(),
      lng: f.geometry.coordinates[0],
      lat: f.geometry.coordinates[1],
    })
  }
  return out
}
