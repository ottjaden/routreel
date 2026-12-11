import { useEffect, useRef } from 'react'
import * as maplibregl from 'maplibre-gl'
import type { GeoJSONSource, Map as MLMap } from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import type { LegGeometry, Project } from '../types'
import { mapStyleById } from '../lib/mapStyles'
import { DASHED_MODES } from '../lib/modes'

const EMPTY: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features: [] }

export function linesCollection(legs: LegGeometry[]): GeoJSON.FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: legs.map((l) => ({
      type: 'Feature',
      properties: { mode: l.mode, dashed: DASHED_MODES.includes(l.mode) },
      geometry: { type: 'LineString', coordinates: l.coords },
    })),
  }
}

export function stopsCollection(project: Project): GeoJSON.FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: project.stops.map((s, i) => ({
      type: 'Feature',
      properties: { id: s.id, index: i },
      geometry: { type: 'Point', coordinates: [s.lng, s.lat] },
    })),
  }
}

/** Adds (or re-adds after a style change) all RouteReel sources & layers. */
function ensureLayers(map: MLMap, project: Project, dark: boolean) {
  const { lineColor, lineWidth, trainTicks } = project.style
  if (!map.getSource('rr-lines')) map.addSource('rr-lines', { type: 'geojson', data: EMPTY, lineMetrics: false })
  if (!map.getSource('rr-stops')) map.addSource('rr-stops', { type: 'geojson', data: EMPTY })

  const halo = dark ? 'rgba(0,0,0,0.35)' : 'rgba(255,255,255,0.85)'
  const layers: maplibregl.LayerSpecification[] = [
    {
      id: 'rr-line-halo', type: 'line', source: 'rr-lines',
      filter: ['!', ['get', 'dashed']],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': halo, 'line-width': lineWidth + 3 },
    },
    {
      id: 'rr-line-solid', type: 'line', source: 'rr-lines',
      filter: ['!', ['get', 'dashed']],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': lineColor, 'line-width': lineWidth },
    },
    {
      id: 'rr-line-ticks', type: 'line', source: 'rr-lines',
      filter: ['==', ['get', 'mode'], 'train'],
      layout: { 'line-cap': 'butt', 'line-join': 'round', visibility: trainTicks ? 'visible' : 'none' },
      paint: { 'line-color': lineColor, 'line-width': lineWidth * 2.6, 'line-dasharray': [0.35, 3.2] },
    },
    {
      id: 'rr-line-dashed', type: 'line', source: 'rr-lines',
      filter: ['get', 'dashed'],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': lineColor, 'line-width': lineWidth, 'line-dasharray': [0.1, 2.2] },
    },
    {
      id: 'rr-stop-shadow', type: 'circle', source: 'rr-stops',
      paint: { 'circle-radius': 10, 'circle-color': '#000', 'circle-opacity': 0.22, 'circle-blur': 0.9, 'circle-translate': [0, 2] },
    },
    {
      id: 'rr-stop', type: 'circle', source: 'rr-stops',
      paint: { 'circle-radius': 6.5, 'circle-color': lineColor, 'circle-stroke-color': '#ffffff', 'circle-stroke-width': 2.75 },
    },
  ]
  for (const l of layers) if (!map.getLayer(l.id)) map.addLayer(l)
}

function applyStyle(map: MLMap, project: Project) {
  const { lineColor, lineWidth, trainTicks } = project.style
  if (!map.getLayer('rr-line-solid')) return
  map.setPaintProperty('rr-line-solid', 'line-color', lineColor)
  map.setPaintProperty('rr-line-solid', 'line-width', lineWidth)
  map.setPaintProperty('rr-line-halo', 'line-width', lineWidth + 3)
  map.setPaintProperty('rr-line-dashed', 'line-color', lineColor)
  map.setPaintProperty('rr-line-dashed', 'line-width', lineWidth)
  map.setPaintProperty('rr-line-ticks', 'line-color', lineColor)
  map.setPaintProperty('rr-line-ticks', 'line-width', lineWidth * 2.6)
  map.setLayoutProperty('rr-line-ticks', 'visibility', trainTicks ? 'visible' : 'none')
  map.setPaintProperty('rr-stop', 'circle-color', lineColor)
}

function boundsOf(project: Project, legs: LegGeometry[]) {
  const b = new maplibregl.LngLatBounds()
  for (const s of project.stops) b.extend([s.lng, s.lat])
  for (const l of legs) for (const c of l.coords) b.extend(c)
  return b
}

interface Props {
  project: Project
  legs: LegGeometry[]
  width: number
  height: number
  onMap?: (map: MLMap | null) => void
}

export function MapView({ project, legs, width, height, onMap }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const mapRef = useRef<MLMap | null>(null)
  const readyRef = useRef(false)
  const latest = useRef({ project, legs })
  latest.current = { project, legs }
  const styleId = project.style.mapStyle

  // Create the map once.
  useEffect(() => {
    if (!ref.current) return
    const style = mapStyleById(latest.current.project.style.mapStyle)
    const map = new maplibregl.Map({
      container: ref.current,
      style: style.url,
      center: [8.5, 47.3],
      zoom: 3,
      attributionControl: { compact: true },
      canvasContextAttributes: { preserveDrawingBuffer: true, antialias: true },
      fadeDuration: 0,
    })
    mapRef.current = map
    map.on('style.load', () => {
      const { project: p, legs: l } = latest.current
      ensureLayers(map, p, mapStyleById(p.style.mapStyle).dark)
      ;(map.getSource('rr-lines') as GeoJSONSource).setData(linesCollection(l))
      ;(map.getSource('rr-stops') as GeoJSONSource).setData(stopsCollection(p))
    })
    map.once('load', () => {
      readyRef.current = true
      const { project: p, legs: l } = latest.current
      if (p.stops.length) map.fitBounds(boundsOf(p, l), { padding: 48, duration: 0, maxZoom: 8 })
    })
    onMap?.(map)
    return () => {
      onMap?.(null)
      map.remove()
      mapRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Map style switch.
  const firstStyle = useRef(true)
  useEffect(() => {
    if (firstStyle.current) {
      firstStyle.current = false
      return
    }
    mapRef.current?.setStyle(mapStyleById(styleId).url)
  }, [styleId])

  // Data.
  useEffect(() => {
    const map = mapRef.current
    const src = map?.getSource('rr-lines') as GeoJSONSource | undefined
    src?.setData(linesCollection(legs))
    ;(map?.getSource('rr-stops') as GeoJSONSource | undefined)?.setData(stopsCollection(project))
  }, [legs, project])

  useEffect(() => {
    if (mapRef.current) applyStyle(mapRef.current, project)
  }, [project.style, project])

  // Refit when the set of stops changes.
  const stopSig = project.stops.map((s) => `${s.lng},${s.lat}`).join('|')
  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    map.resize() // the frame may just have changed size
    if (!readyRef.current || !project.stops.length) return
    map.fitBounds(boundsOf(project, legs), { padding: 48, duration: 700, maxZoom: 8 })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stopSig, width, height])


  return <div ref={ref} style={{ width, height }} className="absolute inset-0" />
}
