import { useEffect, useReducer } from 'react'
import type { AnimationSettings, ExportSettings, Project, Stop, StyleSettings, TransportMode } from '../types'
import { loadJSON, saveJSON } from '../lib/storage'
import { DEFAULT_ANIMATION, DEFAULT_STYLE, sampleProject } from '../lib/sample'
import { defaultModeFor } from '../lib/geo'
import { uid } from '../lib/id'

const STORAGE_KEY = 'routereel:project:v1'

export const legKey = (fromId: string, toId: string) => `${fromId}>${toId}`

export function legMode(p: Project, from: Stop, to: Stop): TransportMode {
  return p.legs[legKey(from.id, to.id)]?.mode ?? defaultModeFor([from.lng, from.lat], [to.lng, to.lat])
}

export type Action =
  | { type: 'setName'; name: string }
  | { type: 'addStop'; stop: Omit<Stop, 'id'> }
  | { type: 'updateStop'; id: string; patch: Partial<Stop> }
  | { type: 'removeStop'; id: string }
  | { type: 'duplicateStop'; id: string }
  | { type: 'moveStop'; from: number; to: number }
  | { type: 'setLegMode'; fromId: string; toId: string; mode: TransportMode }
  | { type: 'setStyle'; patch: Partial<StyleSettings> }
  | { type: 'setAnimation'; patch: Partial<AnimationSettings> }
  | { type: 'setExport'; patch: Partial<ExportSettings> }
  | { type: 'replace'; project: Project }

/** Freeze the current (default) mode of every leg so that reordering doesn't silently change it. */
function pruneLegs(p: Project): Project {
  const legs: Project['legs'] = {}
  for (let i = 0; i < p.stops.length - 1; i++) {
    const k = legKey(p.stops[i].id, p.stops[i + 1].id)
    if (p.legs[k]) legs[k] = p.legs[k]
  }
  return { ...p, legs }
}

function reducer(p: Project, a: Action): Project {
  switch (a.type) {
    case 'setName':
      return { ...p, name: a.name }
    case 'addStop':
      return pruneLegs({ ...p, stops: [...p.stops, { ...a.stop, id: uid() }] })
    case 'updateStop':
      return { ...p, stops: p.stops.map((s) => (s.id === a.id ? { ...s, ...a.patch } : s)) }
    case 'removeStop':
      return pruneLegs({ ...p, stops: p.stops.filter((s) => s.id !== a.id) })
    case 'duplicateStop': {
      const i = p.stops.findIndex((s) => s.id === a.id)
      if (i < 0) return p
      const copy = { ...p.stops[i], id: uid() }
      const stops = [...p.stops.slice(0, i + 1), copy, ...p.stops.slice(i + 1)]
      return pruneLegs({ ...p, stops })
    }
    case 'moveStop': {
      if (a.from === a.to) return p
      const stops = [...p.stops]
      const [s] = stops.splice(a.from, 1)
      stops.splice(a.to, 0, s)
      return pruneLegs({ ...p, stops })
    }
    case 'setLegMode':
      return { ...p, legs: { ...p.legs, [legKey(a.fromId, a.toId)]: { mode: a.mode } } }
    case 'setStyle':
      return { ...p, style: { ...p.style, ...a.patch } }
    case 'setAnimation':
      return { ...p, animation: { ...p.animation, ...a.patch } }
    case 'setExport':
      return { ...p, export: { ...p.export, ...a.patch } }
    case 'replace':
      return a.project
  }
}

function initial(): Project {
  const saved = loadJSON<Project>(STORAGE_KEY)
  if (saved && Array.isArray(saved.stops)) {
    // Merge with defaults so older saves pick up new settings.
    return {
      ...saved,
      style: { ...DEFAULT_STYLE, ...saved.style },
      animation: { ...DEFAULT_ANIMATION, ...saved.animation },
      export: { ...{ aspect: '9:16' as const, fps: 30 as const }, ...saved.export },
      legs: saved.legs ?? {},
    }
  }
  return sampleProject()
}

export function useProject() {
  const [project, dispatch] = useReducer(reducer, undefined, initial)

  useEffect(() => {
    const t = setTimeout(() => {
      if (!saveJSON(STORAGE_KEY, project)) {
        // Probably over quota because of photos: save without them.
        saveJSON(STORAGE_KEY, { ...project, stops: project.stops.map((s) => ({ ...s, photo: undefined })) })
      }
    }, 300)
    return () => clearTimeout(t)
  }, [project])

  return [project, dispatch] as const
}
