import type { Map as MLMap } from 'maplibre-gl'
import { mercX, mercY } from '../lib/geo'
import type { LngLat } from '../types'

/**
 * Warms the browser's HTTP cache with the map tiles the camera is going to need,
 * so the imagery is already there when the camera arrives (e.g. after a long
 * flight). MapLibre then gets the tiles from the cache instantly.
 *
 * Tiles are fetched in the order they were queued; `urgent` requests jump the
 * queue (used for whatever comes up next while playing).
 */
export class TilePrefetcher {
  private queue: string[] = []
  private queued = new Set<string>()
  private fetched = new Set<string>()
  private active = 0
  private readonly concurrency = 8

  private map: MLMap

  constructor(map: MLMap) {
    this.map = map
  }

  reset() {
    this.queue = []
    this.queued.clear()
  }

  /** Number of tiles still waiting or in flight. */
  get pending() {
    return this.queue.length + this.active
  }

  /** Queue the tiles a `w`×`h` view centered on `center` at `zoom` would need. */
  around(center: LngLat, zoom: number, w: number, h: number, pitch: number, urgent = false) {
    const urls = this.tilesFor(center, zoom, w, h, pitch)
    if (urgent) {
      const fresh = urls.filter((u) => !this.fetched.has(u))
      const set = new Set(fresh)
      this.queue = [...fresh, ...this.queue.filter((u) => !set.has(u))]
      fresh.forEach((u) => this.queued.add(u))
    } else {
      for (const u of urls) {
        if (this.fetched.has(u) || this.queued.has(u)) continue
        this.queued.add(u)
        this.queue.push(u)
      }
    }
    this.pump()
  }

  private tilesFor(center: LngLat, zoom: number, w: number, h: number, pitch: number): string[] {
    const out: string[] = []
    const style = this.map.getStyle()
    if (!style) return out
    for (const [id, def] of Object.entries(style.sources)) {
      if (def.type !== 'raster' && def.type !== 'vector') continue
      type TileInfo = { tiles?: string[]; tileSize?: number; maxzoom?: number; minzoom?: number }
      // The style spec has the URLs right away; a loaded source (e.g. from TileJSON) only later.
      const spec = def as TileInfo
      const loaded = this.map.getSource(id) as unknown as TileInfo | undefined
      const src: TileInfo = spec.tiles?.length ? spec : { ...spec, ...loaded }
      const tiles = src.tiles
      if (!tiles?.length) continue
      const tileSize = src.tileSize ?? (def.type === 'raster' ? 256 : 512)
      const zf = zoom + Math.log2(512 / tileSize)
      const tz = Math.max(src.minzoom ?? 0, Math.min(src.maxzoom ?? 22, def.type === 'raster' ? Math.round(zf) : Math.floor(zf)))
      const n = Math.pow(2, tz)
      const url = (x: number, y: number) =>
        tiles[0].replace('{z}', String(tz)).replace('{x}', String(x)).replace('{y}', String(y))
      if (tz <= 3) {
        // Whole-globe views: the visible hemisphere is most of the level anyway.
        for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) out.push(url(x, y))
        continue
      }
      const pxPerTile = (512 * Math.pow(2, zoom)) / n
      const cx = mercX(center[0]) * n
      const cy = mercY(center[1]) * n
      const hx = (w * 0.65) / pxPerTile
      const up = ((h * 0.7) / pxPerTile) * (1 + pitch / 25) // tilted views see further north
      const down = (h * 0.6) / pxPerTile
      for (let y = Math.floor(cy - up); y <= Math.floor(cy + down); y++) {
        if (y < 0 || y >= n) continue
        for (let x = Math.floor(cx - hx); x <= Math.floor(cx + hx); x++) {
          out.push(url(((x % n) + n) % n, y))
        }
      }
    }
    return out
  }

  private pump() {
    while (this.active < this.concurrency && this.queue.length) {
      const url = this.queue.shift()!
      this.queued.delete(url)
      if (this.fetched.has(url)) continue
      this.fetched.add(url)
      this.active++
      fetch(url, { mode: 'cors', credentials: 'same-origin' })
        .then((r) => r.arrayBuffer())
        .catch(() => this.fetched.delete(url))
        .finally(() => {
          this.active--
          this.pump()
        })
    }
  }
}
