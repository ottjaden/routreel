import { Fragment, useState } from 'react'
import type { LegGeometry, Project } from '../types'
import type { Action } from '../state/project'
import { StopCard } from './StopCard'
import { LegEditor } from './LegEditor'
import { PlaceSearch } from './PlaceSearch'
import { IconPin } from '../icons/ui'

export function StopList({ project, legs, dispatch }: { project: Project; legs: LegGeometry[]; dispatch: (a: Action) => void }) {
  const [dragIndex, setDragIndex] = useState<number | null>(null)
  const [hover, setHover] = useState<{ index: number; pos: 'before' | 'after' } | null>(null)

  const legByFrom = new Map(legs.map((l) => [l.fromId, l]))

  const endDrag = () => {
    setDragIndex(null)
    setHover(null)
  }

  return (
    <div className="space-y-3">
      <PlaceSearch
        onPick={(r) =>
          dispatch({
            type: 'addStop',
            stop: { name: r.name, subtitle: r.subtitle, country: r.country, countryCode: r.countryCode, lng: r.lng, lat: r.lat },
          })
        }
      />

      {project.stops.length === 0 && (
        <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-ink-700 px-6 py-8 text-center">
          <IconPin className="h-6 w-6 text-ink-400" />
          <p className="text-sm font-medium text-white">No stops yet</p>
          <p className="text-xs text-ink-400">Search for a place above to start your route.</p>
        </div>
      )}

      <div>
        {project.stops.map((s, i) => {
          const leg = legByFrom.get(s.id)
          return (
            <Fragment key={s.id}>
              <StopCard
                stop={s}
                index={i}
                dispatch={dispatch}
                dragging={dragIndex === i}
                dropHint={dragIndex !== null && hover?.index === i && dragIndex !== i ? hover.pos : null}
                onDragStart={(e) => {
                  setDragIndex(i)
                  e.dataTransfer.effectAllowed = 'move'
                  e.dataTransfer.setData('text/plain', String(i))
                  const card = (e.currentTarget as HTMLElement).parentElement?.parentElement
                  if (card) e.dataTransfer.setDragImage(card, 20, 20)
                }}
                onDragOver={(e) => {
                  if (dragIndex === null) return
                  e.preventDefault()
                  const r = (e.currentTarget as HTMLElement).getBoundingClientRect()
                  const pos = e.clientY < r.top + r.height / 2 ? 'before' : 'after'
                  if (hover?.index !== i || hover.pos !== pos) setHover({ index: i, pos })
                }}
                onDrop={(e) => {
                  e.preventDefault()
                  if (dragIndex === null || !hover) return endDrag()
                  let to = hover.pos === 'before' ? hover.index : hover.index + 1
                  if (dragIndex < to) to -= 1
                  dispatch({ type: 'moveStop', from: dragIndex, to })
                  endDrag()
                }}
                onDragEnd={endDrag}
              />
              {leg && i < project.stops.length - 1 && (
                <LegEditor
                  leg={leg}
                  onChange={(mode) => dispatch({ type: 'setLegMode', fromId: leg.fromId, toId: leg.toId, mode })}
                />
              )}
            </Fragment>
          )
        })}
      </div>
    </div>
  )
}
