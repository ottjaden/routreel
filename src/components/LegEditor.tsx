import type { LegGeometry, TransportMode } from '../types'
import { MODES } from '../lib/modes'
import { VehicleIcon } from '../icons/vehicles'
import { IconSpinner } from '../icons/ui'

export const formatKm = (km: number) =>
  km >= 100 ? `${Math.round(km).toLocaleString('en-US')} km` : `${km.toFixed(km < 10 ? 1 : 0)} km`

export function LegEditor({ leg, onChange }: { leg: LegGeometry; onChange: (m: TransportMode) => void }) {
  return (
    <div className="flex items-center gap-2 py-1.5 pl-[33px]">
      <div className="h-9 w-px shrink-0 border-l border-dashed border-ink-600" />
      <div className="flex flex-1 items-center justify-between gap-2">
        <div className="flex rounded-lg bg-ink-900 p-0.5 ring-1 ring-ink-700/60" role="radiogroup" aria-label="Transport mode">
          {MODES.map((m) => {
            const on = m.id === leg.mode
            return (
              <button
                key={m.id}
                role="radio"
                aria-checked={on}
                title={m.label}
                aria-label={m.label}
                onClick={() => onChange(m.id)}
                className={`flex h-7 w-7 items-center justify-center rounded-md transition ${
                  on ? 'bg-accent text-white shadow-sm shadow-accent/30' : 'text-ink-400 hover:bg-white/[0.05] hover:text-white'
                }`}
              >
                <VehicleIcon mode={m.id} className="h-[15px] w-[15px]" />
              </button>
            )
          })}
        </div>
        <div className="flex items-center gap-1.5 text-[11px] tabular-nums text-ink-400">
          {leg.status === 'loading' && <IconSpinner className="h-3 w-3" />}
          {leg.status === 'fallback' && <span title="Road route unavailable, showing a direct line">direct ·</span>}
          {formatKm(leg.distanceKm)}
        </div>
      </div>
    </div>
  )
}
