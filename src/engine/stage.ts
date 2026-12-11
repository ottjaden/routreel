import * as maplibregl from 'maplibre-gl'
import type { Map as MLMap } from 'maplibre-gl'
import type { Project } from '../types'
import { mapStyleById, satelliteSource, SAT_LAYER } from '../lib/mapStyles'
import { renderStateAt, type FrameState } from './renderState'
import type { Timeline } from './timeline'
import { drawOverlay, drawSpace, type DrawEnv } from './draw'
import { onAssetLoaded } from './assets'
import { TilePrefetcher } from './prefetch'

/**
 * Owns the MapLibre map and the overlay canvas, and draws any point in time
 * of a timeline into them (preview) or into an export canvas.
 */
export class Stage {
  map: MLMap
  private overlay: HTMLCanvasElement
  private bg: HTMLCanvasElement
  private tl: Timeline | null = null
  private project: Project
  private pr = 1
  private time = 0
  private last: FrameState | null = null
  private countryState = new Map<string, number>()
  private styleReady = false
  private disposeAsset: () => void
  private exporting = false
  private prefetcher: TilePrefetcher
  /** Camera positions sampled over the whole timeline (for tile prefetching). */
  private plan: { t: number; center: [number, number]; zoom: number; pitch: number }[] = []
  private planned = false
  private lastUrgent = -Infinity
  private satTileSize = 256

  constructor(container: HTMLDivElement, overlay: HTMLCanvasElement, bg: HTMLCanvasElement, project: Project, pixelRatio: number) {
    this.overlay = overlay
    this.bg = bg
    this.project = project
    this.pr = pixelRatio
    const st = mapStyleById(project.style.mapStyle)
    this.map = new maplibregl.Map({
      container,
      style: st.style,
      center: [8.5, 47.3],
      zoom: 3,
      interactive: false,
      attributionControl: false,
      pixelRatio,
      fadeDuration: 0,
      // Keep plenty of tiles in memory, so revisited places show up instantly.
      maxTileCacheSize: 1200,
      canvasContextAttributes: { preserveDrawingBuffer: true, antialias: true },
    })
    this.prefetcher = new TilePrefetcher(this.map)
    this.map.on('style.load', () => this.onStyleLoad())
    // Vector styles learn their tile URLs from TileJSON after the style loads: plan again then.
    this.map.on('sourcedata', (e) => {
      if (e.sourceDataType === 'metadata' && e.sourceId !== 'rr-countries') {
        this.planned = false
        this.prefetchAll()
      }
    })
    // When tiles stream in while paused, refresh the overlay (frosted panels sample the map).
    this.map.on('idle', () => {
      if (!this.exporting) this.drawOverlayOnly()
    })
    this.disposeAsset = onAssetLoaded(() => {
      if (!this.exporting) this.drawOverlayOnly()
    })
  }

  destroy() {
    this.disposeAsset()
    this.map.remove()
  }

  private onStyleLoad() {
    const map = this.map
    try {
      map.setProjection({ type: 'globe' })
    } catch {
      /* older engines: stay on Mercator */
    }
    const dark = mapStyleById(this.project.style.mapStyle).dark
    try {
      map.setSky({
        'sky-color': dark ? '#0b1c3a' : '#cfe0f3',
        'horizon-color': dark ? '#3a6db3' : '#ffffff',
        'fog-color': dark ? '#1b3a66' : '#e8eef5',
        'sky-horizon-blend': 0.6,
        'horizon-fog-blend': 0.6,
        'fog-ground-blend': 0.9,
        'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 1, 5, 1, 7, 0],
      })
    } catch {
      /* sky not supported */
    }
    if (!map.getSource('rr-countries')) {
      map.addSource('rr-countries', { type: 'geojson', data: `${import.meta.env.BASE_URL}countries.geojson`, promoteId: 'iso' })
    }
    const before = map.getStyle().layers.find((l) => l.type === 'symbol')?.id
    const color = this.project.style.lineColor
    const sat = this.project.style.mapStyle === 'satellite'
    if (!map.getLayer('rr-country-fill')) {
      map.addLayer(
        {
          id: 'rr-country-fill',
          type: 'fill',
          source: 'rr-countries',
          paint: { 'fill-color': color, 'fill-opacity': ['*', sat ? 0.26 : 0.2, ['coalesce', ['feature-state', 'v'], 0]] },
        },
        before,
      )
      map.addLayer(
        {
          id: 'rr-country-line',
          type: 'line',
          source: 'rr-countries',
          paint: {
            'line-color': ['case', ['>', ['coalesce', ['feature-state', 'v'], 0], 0], color, '#ffffff'],
            'line-opacity': sat ? ['+', 0.22, ['*', 0.55, ['coalesce', ['feature-state', 'v'], 0]]] : ['*', 0.6, ['coalesce', ['feature-state', 'v'], 0]],
            'line-width': ['interpolate', ['linear'], ['zoom'], 1, 0.5, 6, 1.1],
          },
        },
        before,
      )
    }
    this.countryState.clear()
    this.styleReady = true
    this.satTileSize = 256
    this.planned = false
    this.prefetchAll()
    this.drawBackground()
    this.renderAt(this.time)
  }

  setProject(project: Project) {
    const prevStyle = this.project.style.mapStyle
    const prevColor = this.project.style.lineColor
    this.project = project
    if (project.style.mapStyle !== prevStyle) {
      this.styleReady = false
      this.map.setStyle(mapStyleById(project.style.mapStyle).style)
      return
    }
    if (project.style.lineColor !== prevColor && this.map.getLayer('rr-country-fill')) {
      this.map.setPaintProperty('rr-country-fill', 'fill-color', project.style.lineColor)
      this.map.setPaintProperty('rr-country-line', 'line-color', [
        'case', ['>', ['coalesce', ['feature-state', 'v'], 0], 0], project.style.lineColor, '#ffffff',
      ])
    }
    this.drawBackground()
  }

  setTimeline(tl: Timeline) {
    if (tl !== this.tl) {
      this.prefetcher.reset()
      this.planned = false
      this.lastUrgent = -Infinity
      this.plan = []
      for (let t = 0; t <= tl.duration; t += 200) {
        const c = renderStateAt(tl, t).camera
        this.plan.push({ t, center: c.center, zoom: c.zoom, pitch: c.pitch })
      }
    }
    this.tl = tl
    this.prefetchAll()
  }

  /**
   * Queue every tile the whole video will show, in chronological order, as soon
   * as the timeline is known. The browser loads them in the background while the
   * user edits or watches, so later stops (e.g. after a long flight) are ready.
   */
  private prefetchAll() {
    const tl = this.tl
    if (!tl || !this.styleReady || this.planned || this.exporting) return
    this.planned = true
    const { w, h } = tl.design
    for (const p of this.plan) this.prefetcher.around(p.center, p.zoom, w, h, p.pitch)
  }

  /** While playing, move the tiles of the next ~20 s to the front of the queue. */
  private prefetchAhead(t: number) {
    const tl = this.tl
    if (!tl || !this.styleReady) return
    if (Math.abs(t - this.lastUrgent) < 1500 && t >= this.lastUrgent) return
    this.lastUrgent = t
    const { w, h } = tl.design
    // Furthest first, so the nearest end up at the very front.
    const ahead = this.plan.filter((p) => p.t >= t - 200 && p.t <= t + 20000).reverse()
    for (const p of ahead) this.prefetcher.around(p.center, p.zoom, w, h, p.pitch, true)
  }

  /** Tiles still queued or loading (for tests). */
  get prefetchPending() {
    return this.prefetcher.pending
  }

  /** Swap the satellite source's tile size without reloading the whole style. */
  private setSatelliteTileSize(size: number) {
    const map = this.map
    if (this.project.style.mapStyle !== 'satellite' || !this.styleReady || this.satTileSize === size) return
    const layer = map.getStyle().layers.find((l) => l.id === SAT_LAYER)
    if (!layer || !map.getSource('satellite')) return
    map.removeLayer(SAT_LAYER)
    map.removeSource('satellite')
    map.addSource('satellite', satelliteSource(size))
    map.addLayer(layer, map.getLayer('rr-country-fill') ? 'rr-country-fill' : undefined)
    this.satTileSize = size
  }

  setPixelRatio(pr: number) {
    if (Math.abs(pr - this.pr) < 0.01) return
    this.pr = pr
    this.map.setPixelRatio(pr)
    this.resizeCanvases()
  }

  resize() {
    this.map.resize()
    this.resizeCanvases()
  }

  private resizeCanvases() {
    if (!this.tl) return
    const { w, h } = this.tl.design
    for (const c of [this.overlay, this.bg]) {
      c.width = Math.round(w * this.pr)
      c.height = Math.round(h * this.pr)
    }
    this.drawBackground()
  }

  private drawBackground() {
    if (!this.tl) return
    const ctx = this.bg.getContext('2d')!
    ctx.setTransform(this.pr, 0, 0, this.pr, 0, 0)
    drawSpace(ctx, this.tl.design.w, this.tl.design.h, mapStyleById(this.project.style.mapStyle).dark)
  }

  private env(mapPixelRatio: number): DrawEnv {
    const st = mapStyleById(this.project.style.mapStyle)
    return {
      W: this.tl!.design.w,
      H: this.tl!.design.h,
      project: (ll) => this.map.project(ll),
      occluded: this.occlusionTest(),
      mapCanvas: this.map.getCanvas(),
      mapPixelRatio,
      style: this.project.style,
      anim: this.project.animation,
      darkMap: st.dark,
      attribution: st.attribution,
    }
  }

  /**
   * On the globe, a point is hidden behind it when projecting it to the screen and
   * back lands somewhere else (the front surface at that pixel).
   */
  private occlusionTest(): (ll: [number, number]) => boolean {
    const map = this.map
    if (map.getProjection()?.type !== 'globe') return () => false
    const D2R = Math.PI / 180
    return (ll) => {
      const q = map.unproject(map.project(ll))
      const dLat = (q.lat - ll[1]) * D2R
      const dLng = (q.lng - ll[0]) * D2R
      const h = Math.sin(dLat / 2) ** 2 + Math.cos(ll[1] * D2R) * Math.cos(q.lat * D2R) * Math.sin(dLng / 2) ** 2
      return 2 * Math.asin(Math.min(1, Math.sqrt(h))) > 1.5 * D2R
    }
  }

  private applyCamera(fs: FrameState) {
    const { padTop = 0, ...cam } = fs.camera
    this.map.jumpTo({ ...cam, padding: { top: padTop, bottom: 0, left: 0, right: 0 } })
    if (!this.styleReady || !this.map.getSource('rr-countries')) return
    const on = this.project.style.highlightCountries
    const codes = new Set([...this.countryState.keys(), ...Object.keys(fs.countries)])
    for (const code of codes) {
      const v = on ? (fs.countries[code] ?? 0) : 0
      if (this.countryState.get(code) === v) continue
      this.countryState.set(code, v)
      this.map.setFeatureState({ source: 'rr-countries', id: code }, { v })
    }
  }

  /** Render time `t` to the preview (synchronously). */
  renderAt(t: number) {
    this.time = t
    if (!this.tl || this.exporting) return
    this.prefetchAhead(t)
    const fs = renderStateAt(this.tl, t)
    this.last = fs
    this.applyCamera(fs)
    if (this.styleReady) this.map.redraw()
    this.paintOverlay(fs)
  }

  private drawOverlayOnly() {
    if (this.last && this.tl) this.paintOverlay(this.last)
  }

  private paintOverlay(fs: FrameState) {
    const ctx = this.overlay.getContext('2d')!
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, this.overlay.width, this.overlay.height)
    ctx.setTransform(this.pr, 0, 0, this.pr, 0, 0)
    drawOverlay(ctx, this.tl!, fs, this.env(this.pr))
  }

  // ---------------------------------------------------------------- export --
  beginExport(scale: number) {
    this.exporting = true
    this.setSatelliteTileSize(128)
    this.map.setPixelRatio(scale)
  }

  endExport() {
    this.exporting = false
    this.setSatelliteTileSize(256)
    this.map.setPixelRatio(this.pr)
    this.resizeCanvases()
    this.renderAt(this.time)
  }

  private waitForMap(timeoutMs = 10000): Promise<void> {
    const map = this.map
    if (this.styleReady && map.areTilesLoaded() && map.isStyleLoaded()) return Promise.resolve()
    return new Promise((resolve) => {
      let done = false
      const finish = () => {
        if (done) return
        done = true
        clearTimeout(timer)
        map.off('idle', finish)
        resolve()
      }
      const timer = setTimeout(finish, timeoutMs)
      map.on('idle', finish)
      map.triggerRepaint()
    })
  }

  /** Render one export frame at time `t` into `ctx` (sized design × scale). */
  async renderExportFrame(ctx: CanvasRenderingContext2D, t: number, scale: number) {
    const tl = this.tl!
    const fs = renderStateAt(tl, t)
    this.applyCamera(fs)
    this.map.redraw()
    // If tiles were still missing, the 'idle' render that ends the wait already
    // contains this exact camera with every tile, so no second redraw is needed.
    await this.waitForMap()
    const { w, h } = tl.design
    ctx.setTransform(scale, 0, 0, scale, 0, 0)
    drawSpace(ctx, w, h, mapStyleById(this.project.style.mapStyle).dark)
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.drawImage(this.map.getCanvas(), 0, 0, w * scale, h * scale)
    ctx.setTransform(scale, 0, 0, scale, 0, 0)
    drawOverlay(ctx, tl, fs, this.env(scale))
  }

  /** For debugging / tests. */
  get styleLoaded() {
    return this.styleReady
  }
}

