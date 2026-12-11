import type { AspectId, FontId, LabelStyle, LegGeometry, Project } from '../types'
import { IconDownload } from '../icons/ui'
import type { Action } from '../state/project'
import { MAP_STYLES } from '../lib/mapStyles'
import { StopList } from './StopList'
import { Field, Section, Segmented, Slider, Toggle } from './ui'
import { formatKm } from './LegEditor'

const LINE_COLORS = ['#5cc8ff', '#ff6b4a', '#34d399', '#facc15', '#a78bfa', '#f472b6', '#ffffff']
const FONTS: FontId[] = ['Inter', 'Poppins', 'Playfair Display']

export function Sidebar({ project, legs, dispatch, onExport }: { project: Project; legs: LegGeometry[]; dispatch: (a: Action) => void; onExport: () => void }) {
  const { style, animation: anim } = project
  const setAnim = (patch: Partial<Project['animation']>) => dispatch({ type: 'setAnimation', patch })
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
            <div className="grid grid-cols-4 gap-2">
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
                  <div className="truncate bg-ink-850 px-1.5 py-1.5 text-[10.5px] font-medium text-ink-300">{m.label}</div>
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

          <Field label="Vehicle size" value={`${Math.round(style.vehicleSize * 100)}%`}>
            <Slider label="Vehicle size" value={style.vehicleSize} min={0.6} max={1.6} step={0.05} onChange={(v) => setStyle({ vehicleSize: v })} />
          </Field>

          <Field label="Labels">
            <Segmented<LabelStyle>
              value={style.labelStyle}
              onChange={(v) => setStyle({ labelStyle: v })}
              options={[{ value: 'auto', label: 'Auto' }, { value: 'dark', label: 'Glass' }, { value: 'light', label: 'White' }]}
            />
          </Field>

          <Field label="Font">
            <div className="grid grid-cols-3 gap-2">
              {FONTS.map((f) => (
                <button
                  key={f}
                  onClick={() => setStyle({ font: f })}
                  className={`rounded-xl px-2 py-2 text-center ring-1 transition ${style.font === f ? 'bg-white/[0.06] ring-2 ring-accent' : 'ring-ink-700 hover:ring-ink-600'}`}
                >
                  <span className="block text-[17px] font-semibold leading-tight text-white" style={{ fontFamily: `"${f}"` }}>Aa</span>
                  <span className="block truncate text-[10px] text-ink-400">{f}</span>
                </button>
              ))}
            </div>
          </Field>

          <div className="space-y-2.5">
            <Toggle label="Highlight visited countries" checked={style.highlightCountries} onChange={(v) => setStyle({ highlightCountries: v })} />
            <Toggle label="Dashed plane & boat lines" checked={style.dashed} onChange={(v) => setStyle({ dashed: v })} />
            <Toggle label="Railway ticks on train legs" checked={style.trainTicks} onChange={(v) => setStyle({ trainTicks: v })} />
          </div>
        </div>
      </Section>

      <Section title="Animation">
        <div className="space-y-5">
          <Field label="Speed" value={`${anim.speed.toFixed(2).replace(/0$/, '')}×`}>
            <Slider label="Speed" value={anim.speed} min={0.5} max={2} step={0.05} onChange={(v) => setAnim({ speed: v })} />
          </Field>
          <Field label="Camera tilt" value={`${anim.pitch}°`}>
            <Slider label="Camera tilt" value={anim.pitch} min={0} max={55} step={1} onChange={(v) => setAnim({ pitch: v })} />
          </Field>
          <Field label="Final title">
            <input
              value={anim.endTitle}
              onChange={(e) => setAnim({ endTitle: e.target.value })}
              placeholder="e.g. My 2026"
              className="h-9 w-full rounded-xl border border-ink-700 bg-ink-850 px-3 text-[13px] text-white placeholder:text-ink-400 focus:border-accent/70 focus:outline-none"
              aria-label="Final title"
            />
          </Field>
          <div className="space-y-2.5">
            <Toggle label="Distance & country counter" checked={anim.showCounter} onChange={(v) => setAnim({ showCounter: v })} />
            <Toggle label="Show all names at the end" checked={anim.namesAtEnd} onChange={(v) => setAnim({ namesAtEnd: v })} />
            <Toggle label="Show dates on arrival" checked={anim.showDates} onChange={(v) => setAnim({ showDates: v })} />
            <Toggle label="Show photos" checked={anim.showPhotos} onChange={(v) => setAnim({ showPhotos: v })} />
          </div>
        </div>
      </Section>

      <Section title="Export">
        <div className="space-y-4">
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
          <Field label="Frame rate">
            <Segmented<30 | 60>
              value={project.export.fps}
              onChange={(v) => dispatch({ type: 'setExport', patch: { fps: v } })}
              options={[{ value: 30, label: '30 fps' }, { value: 60, label: '60 fps' }]}
            />
          </Field>
          <button
            onClick={onExport}
            className="flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-accent text-[13px] font-semibold text-white shadow-lg shadow-accent/20 transition hover:brightness-110"
          >
            <IconDownload className="h-4 w-4" /> Export video
          </button>
        </div>
      </Section>
    </aside>
  )
}
