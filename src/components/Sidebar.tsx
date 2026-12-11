import type { AspectId, LegGeometry, Project } from '../types'
import type { Action } from '../state/project'
import { MAP_STYLES } from '../lib/mapStyles'
import { StopList } from './StopList'
import { Field, Section, Segmented, Slider, Toggle } from './ui'
import { formatKm } from './LegEditor'

const LINE_COLORS = ['#ff6b4a', '#2f6bff', '#11a683', '#8b5cf6', '#e8467c', '#111114', '#ffffff']

export function Sidebar({ project, legs, dispatch }: { project: Project; legs: LegGeometry[]; dispatch: (a: Action) => void }) {
  const { style } = project
  const setStyle = (patch: Partial<Project['style']>) => dispatch({ type: 'setStyle', patch })
  const totalKm = legs.reduce((s, l) => s + l.distanceKm, 0)

  return (
    <aside className="scroll-thin flex w-[360px] shrink-0 flex-col overflow-y-auto border-r border-ink-800 bg-ink-900">
      <Section
        title="Stops"
        meta={project.stops.length ? `${project.stops.length} stops · ${formatKm(totalKm)}` : undefined}
      >
        <StopList project={project} legs={legs} dispatch={dispatch} />
      </Section>

      <Section title="Style">
        <div className="space-y-5">
          <Field label="Map style">
            <div className="grid grid-cols-3 gap-2">
              {MAP_STYLES.map((m) => (
                <button
                  key={m.id}
                  onClick={() => setStyle({ mapStyle: m.id })}
                  className={`group overflow-hidden rounded-xl text-left ring-1 transition ${
                    style.mapStyle === m.id ? 'ring-2 ring-accent' : 'ring-ink-700 hover:ring-ink-600'
                  }`}
                >
                  <div className="relative h-12 overflow-hidden" style={{ background: m.swatch[0] }}>
                    <div className="absolute -left-2 top-5 h-10 w-16 rounded-full" style={{ background: m.swatch[1] }} />
                    <div className="absolute right-1 top-1 h-5 w-8 rounded-md" style={{ background: m.swatch[2] }} />
                    <svg viewBox="0 0 60 30" className="absolute inset-0 h-full w-full">
                      <path d="M8 24 C 20 6, 36 26, 52 8" fill="none" stroke={style.lineColor} strokeWidth="2" strokeDasharray="0.1 4" strokeLinecap="round" />
                    </svg>
                  </div>
                  <div className="bg-ink-850 px-2 py-1.5 text-[11px] font-medium text-ink-300">{m.label}</div>
                </button>
              ))}
            </div>
          </Field>

          <Field label="Line color">
            <div className="flex items-center gap-2">
              {LINE_COLORS.map((c) => (
                <button
                  key={c}
                  onClick={() => setStyle({ lineColor: c })}
                  aria-label={`Line color ${c}`}
                  className={`h-7 w-7 rounded-full ring-offset-2 ring-offset-ink-900 transition ${
                    style.lineColor.toLowerCase() === c ? 'ring-2 ring-white' : 'ring-1 ring-white/15 hover:scale-110'
                  }`}
                  style={{ background: c }}
                />
              ))}
              <label className="relative h-7 w-7 cursor-pointer overflow-hidden rounded-full ring-1 ring-white/15" title="Custom color">
                <span className="absolute inset-0" style={{ background: 'conic-gradient(#f44,#fd4,#4f8,#4cf,#84f,#f4c,#f44)' }} />
                <input type="color" value={style.lineColor} onChange={(e) => setStyle({ lineColor: e.target.value })} className="absolute inset-0 opacity-0" aria-label="Custom line color" />
              </label>
            </div>
          </Field>

          <Field label="Line width" value={`${style.lineWidth}px`}>
            <Slider label="Line width" value={style.lineWidth} min={1.5} max={7} step={0.5} onChange={(v) => setStyle({ lineWidth: v })} />
          </Field>

          <Toggle label="Railway ticks on train legs" checked={style.trainTicks} onChange={(v) => setStyle({ trainTicks: v })} />
        </div>
      </Section>

      <Section title="Animation">
        <p className="text-[12px] leading-relaxed text-ink-400">Playback, camera and timing controls are coming in the next step.</p>
      </Section>

      <Section title="Export">
        <Field label="Format">
          <Segmented<AspectId>
            value={project.export.aspect}
            onChange={(v) => dispatch({ type: 'setExport', patch: { aspect: v } })}
            options={[
              { value: '9:16', label: '9:16 Reels' },
              { value: '1:1', label: '1:1 Square' },
              { value: '16:9', label: '16:9 Wide' },
            ]}
          />
        </Field>
      </Section>
    </aside>
  )
}
