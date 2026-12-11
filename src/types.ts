export type LngLat = [number, number]

export type TransportMode = 'plane' | 'train' | 'car' | 'bus' | 'boat' | 'bike' | 'walk'

export interface Stop {
  id: string
  /** Short display name, editable by the user (e.g. "Zurich"). */
  name: string
  /** Full address / secondary line from geocoding. */
  subtitle?: string
  country?: string
  countryCode?: string
  lng: number
  lat: number
  /** ISO date (yyyy-mm-dd). */
  date?: string
  /** Downscaled image as data URL (persistable) or object URL. */
  photo?: string
}

export interface LegConfig {
  mode: TransportMode
}

export type MapStyleId = 'satellite' | 'light' | 'dark' | 'colorful'
export type LabelStyle = 'auto' | 'light' | 'dark'
export type FontId = 'Inter' | 'Poppins' | 'Playfair Display'

export interface StyleSettings {
  mapStyle: MapStyleId
  lineColor: string
  lineWidth: number
  vehicleSize: number
  labelStyle: LabelStyle
  font: FontId
  trainTicks: boolean
  /** Dashed lines for plane & boat legs. */
  dashed: boolean
  /** Tint visited countries on the map. */
  highlightCountries: boolean
}

export interface AnimationSettings {
  /** Global speed multiplier, 0.5 – 2. */
  speed: number
  /** Camera tilt in degrees. */
  pitch: number
  showCounter: boolean
  showPhotos: boolean
  showDates: boolean
  /** Show every place name again in the final overview. */
  namesAtEnd: boolean
  endTitle: string
}

export type AspectId = '9:16' | '16:9' | '1:1'

export interface ExportSettings {
  aspect: AspectId
  fps: 30 | 60
}

export interface Project {
  id: string
  name: string
  stops: Stop[]
  /** Leg settings keyed by `${fromId}>${toId}`. */
  legs: Record<string, LegConfig>
  style: StyleSettings
  animation: AnimationSettings
  export: ExportSettings
}

/** Resolved geometry for one leg, ready for rendering / animation. */
export interface LegGeometry {
  key: string
  fromId: string
  toId: string
  mode: TransportMode
  coords: LngLat[]
  /** Great-circle distance between the stops in km (used for stats). */
  distanceKm: number
  status: 'ready' | 'loading' | 'fallback'
}
