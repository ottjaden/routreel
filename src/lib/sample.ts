import type { Project } from '../types'
import { uid } from './id'

export const DEFAULT_STYLE: Project['style'] = {
  mapStyle: 'satellite',
  lineColor: '#5cc8ff',
  lineWidth: 3,
  vehicleSize: 1,
  labelStyle: 'auto',
  font: 'Inter',
  trainTicks: true,
  dashed: false,
  highlightCountries: true,
}

export const DEFAULT_ANIMATION: Project['animation'] = {
  speed: 1,
  pitch: 35,
  showCounter: true,
  showPhotos: true,
  showDates: true,
  namesAtEnd: true,
  endTitle: 'My 2026',
}

export function sampleProject(): Project {
  const z1 = uid(), lon = uid(), par = uid(), ny = uid(), z2 = uid()
  return {
    id: uid(),
    name: 'My Travels 2026',
    stops: [
      { id: z1, name: 'Zurich', subtitle: 'Zurich, Switzerland', country: 'Switzerland', countryCode: 'CH', lng: 8.5417, lat: 47.3769, date: '2026-03-14' },
      { id: lon, name: 'London', subtitle: 'England, United Kingdom', country: 'United Kingdom', countryCode: 'GB', lng: -0.1276, lat: 51.5072, date: '2026-03-15' },
      { id: par, name: 'Paris', subtitle: 'Ile-de-France, France', country: 'France', countryCode: 'FR', lng: 2.3522, lat: 48.8566, date: '2026-03-19' },
      { id: ny, name: 'New York', subtitle: 'New York, United States', country: 'United States', countryCode: 'US', lng: -74.006, lat: 40.7128, date: '2026-06-02' },
      { id: z2, name: 'Zurich', subtitle: 'Zurich, Switzerland', country: 'Switzerland', countryCode: 'CH', lng: 8.5417, lat: 47.3769, date: '2026-06-12' },
    ],
    legs: {
      [`${z1}>${lon}`]: { mode: 'plane' },
      [`${lon}>${par}`]: { mode: 'train' },
      [`${par}>${ny}`]: { mode: 'plane' },
      [`${ny}>${z2}`]: { mode: 'plane' },
    },
    style: { ...DEFAULT_STYLE },
    animation: { ...DEFAULT_ANIMATION },
    export: { aspect: '9:16', fps: 30 },
  }
}
