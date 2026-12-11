import type { Map as MLMap } from 'maplibre-gl'
import { mercX, mercY } from '../lib/geo'
import type { LngLat } from '../types'

/**
 * Warms the browser's HTTP cache with the map tiles around upcoming stops, so the
 * imagery is already there when the camera arrives (e.g. after a long flight).
 * MapLibre then gets the tiles from the cache instantly.
 */
export class TilePrefetcher {
  private queue: string[] = []
  private done = new Set<string>()
  private active = 0
  private readonly concurrency = 6

  private map: MLMap

  constructor(map: MLMap) {
    this.map = map
  }

  reset() {
    this.queue = []
  }

  /** Queue the tiles a `w`×`h` view centered on `center` at `zoom` would need. */
  around(center: LngLat, zoom: number, w: number, h: number, pitch: number) {
    const style = this.map.getStyle()
    if (!style) return
    for (const [id, def] of Object.entries(style.sources)) {
      if (def.type !== 'raster' && def.type !== 'vector') continue
      const src = this.map.getSource(id) as unknown as { tiles?: string[]; tileSize?: number; maxzoom?: number; minzoom?: number } | undefined
      const tiles = src?.tiles
      if (!tiles?.length) continue
      const tileSize = src?.tileSize ?? (def.type === 'raster' ? 256 : 512)
      const zf = zoom + Math.log2(512 / tileSize)
      const tz = Math.max(src?.minzoom ?? 0, Math.min(src?.maxzoom ?? 22, def.type === 'raster' ? Math.round(zf) : Math.floor(zf)))
      const n = Math.pow(2, tz)
      const pxPerTile = 512 * Math.pow(2, zoom) / n
      const cx = mercX(center[0]) * n
      const cy = mercY(center[1]) * n
      const hx = (w * 0.6) / pxPerTile
      const up = ((h * 0.6) / pxPerTile) * (1 + pitch / 25) // tilted views see further north
      const down = (h * 0.6) / pxPerTile
      for (let y = Math.floor(cy - up); y <= Math.floor(cy + down); y++) {
        if (y < 0 || y >= n) continue
        for (let x = Math.floor(cx - hx); x <= Math.floor(cx + hx); x++) {
          const xx = ((x % n) + n) % n
          const url = tiles[0].replace('{z}', String(tz)).replace('{x}', String(xx)).replace('{y}', String(y))
          if (!this.done.has(url)) {
            this.done.add(url)
            this.queue.push(url)
          }
        }
      }
    }
    this.pump()
  }

  private pump() {
    while (this.active < this.concurrency && this.queue.length) {
      const url = this.queue.shift()!
      this.active++
      fetch(url, { mode: 'cors', credentials: 'same-origin' })
        .then((r) => r.arrayBuffer())
        .catch(() => this.done.delete(url))
        .finally(() => {
          this.active--
          this.pump()
        })
    }
  }
}
