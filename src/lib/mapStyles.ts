import type { StyleSpecification } from 'maplibre-gl'
import type { MapStyleId } from '../types'

const SAT_ATTRIBUTION = 'Sentinel-2 cloudless by EOX · Contains modified Copernicus Sentinel data'
const OSM_ATTRIBUTION = '© OpenFreeMap · © OpenMapTiles · © OpenStreetMap contributors'

/**
 * The satellite style. `tileSize` 256 is used in the preview (4× fewer tiles to
 * load); the export switches to 128 so MapLibre picks one zoom level higher,
 * which keeps the imagery crisp at 2×.
 */
export const satelliteSource = (tileSize: number) => ({
  type: 'raster' as const,
  tiles: ['https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2024_3857/default/g/{z}/{y}/{x}.jpg'],
  tileSize,
  maxzoom: 14,
  attribution: SAT_ATTRIBUTION,
})

export const satelliteStyle = (tileSize: number): StyleSpecification => ({
  version: 8,
  sources: {
    satellite: satelliteSource(tileSize),
  },
  layers: [
    { id: 'background', type: 'background', paint: { 'background-color': '#0c2340' } },
    {
      id: 'satellite',
      type: 'raster',
      source: 'satellite',
      paint: { 'raster-fade-duration': 0, 'raster-saturation': 0.08, 'raster-contrast': 0.06 },
    },
  ],
})

export const SAT_LAYER = 'satellite'

export interface MapStyleDef {
  id: MapStyleId
  label: string
  style: string | StyleSpecification
  dark: boolean
  attribution: string
  swatch: string[]
}

export const MAP_STYLES: MapStyleDef[] = [
  { id: 'satellite', label: 'Satellite', style: satelliteStyle(256), dark: true, attribution: SAT_ATTRIBUTION, swatch: ['#2d4a2a', '#123056', '#6b6a4a'] },
  { id: 'light', label: 'Light', style: 'https://tiles.openfreemap.org/styles/positron', dark: false, attribution: OSM_ATTRIBUTION, swatch: ['#f2f2ef', '#d6dde3', '#ffffff'] },
  { id: 'dark', label: 'Dark', style: 'https://tiles.openfreemap.org/styles/dark', dark: true, attribution: OSM_ATTRIBUTION, swatch: ['#1b1d22', '#2c3038', '#0f1114'] },
  { id: 'colorful', label: 'Colorful', style: 'https://tiles.openfreemap.org/styles/liberty', dark: false, attribution: OSM_ATTRIBUTION, swatch: ['#f4efe4', '#a8d4ee', '#cde6b9'] },
]

export const mapStyleById = (id: MapStyleId) => MAP_STYLES.find((s) => s.id === id) ?? MAP_STYLES[0]
