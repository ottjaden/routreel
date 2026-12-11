import type { MapStyleId } from '../types'

export const MAP_STYLES: { id: MapStyleId; label: string; url: string; dark: boolean; swatch: string[] }[] = [
  { id: 'light', label: 'Light', url: 'https://tiles.openfreemap.org/styles/positron', dark: false, swatch: ['#f2f2ef', '#d6dde3', '#ffffff'] },
  { id: 'dark', label: 'Dark', url: 'https://tiles.openfreemap.org/styles/dark', dark: true, swatch: ['#1b1d22', '#2c3038', '#0f1114'] },
  { id: 'colorful', label: 'Colorful', url: 'https://tiles.openfreemap.org/styles/liberty', dark: false, swatch: ['#f4efe4', '#a8d4ee', '#cde6b9'] },
]

export const mapStyleById = (id: MapStyleId) => MAP_STYLES.find((s) => s.id === id) ?? MAP_STYLES[0]
