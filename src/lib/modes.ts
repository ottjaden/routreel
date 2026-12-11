import type { TransportMode } from '../types'

export const MODES: { id: TransportMode; label: string }[] = [
  { id: 'plane', label: 'Plane' },
  { id: 'train', label: 'Train' },
  { id: 'car', label: 'Car' },
  { id: 'bus', label: 'Bus' },
  { id: 'boat', label: 'Boat' },
  { id: 'bike', label: 'Bike' },
  { id: 'walk', label: 'Walk' },
]

export const ROAD_MODES: TransportMode[] = ['car', 'bus', 'bike', 'walk']
export const DASHED_MODES: TransportMode[] = ['plane', 'boat']

export const PLANE_THRESHOLD_KM = 800

export const modeLabel = (m: TransportMode) => MODES.find((x) => x.id === m)?.label ?? m
