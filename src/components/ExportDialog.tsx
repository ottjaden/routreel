import { useEffect, useRef, useState } from 'react'
import type { Project } from '../types'
import type { Stage } from '../engine/stage'
import type { Timeline } from '../engine/timeline'
import { EXPORT_SCALE } from '../engine/timeline'
import { exportVideo, type ExportResult } from '../engine/exporter'
import { preloadAssets } from '../engine/assets'
import { IconDownload, IconSpinner, IconX } from '../icons/ui'
import { Segmented } from './ui'

type Phase = { k: 'setup' } | { k: 'running'; done: number; total: number; started: number } | { k: 'done'; result: ExportResult; url: string; secs: number } | { k: 'error'; message: string }

const ASPECT_LABEL = { '9:16': 'TikTok / Reels', '16:9': 'YouTube / Widescreen', '1:1': 'Square post' } as const

export function ExportDialog({
  project, timeline, stageRef, onClose, onFps, onAspect,
}: {
  project: Project
  timeline: Timeline
  stageRef: React.RefObject<Stage | null>
  onClose: () => void
  onFps: (f: 30 | 60) => void
  onAspect: (a: Project['export']['aspect']) => void
}) {
  const [phase, setPhase] = useState<Phase>({ k: 'setup' })
  const abortRef = useRef<AbortController | null>(null)
  const w = timeline.design.w * EXPORT_SCALE
  const h = timeline.design.h * EXPORT_SCALE
  const secs = timeline.duration / 1000
  const fileName = `${(project.name || 'routereel').replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-').toLowerCase() || 'routereel'}`

  useEffect(() => () => abortRef.current?.abort(), [])
  useEffect(() => () => {
    if (phase.k === 'done') URL.revokeObjectURL(phase.url)
  }, [phase])

  const start = async () => {
    const stage = stageRef.current
    if (!stage) return
    const ctrl = new AbortController()
    abortRef.current = ctrl
    const started = performance.now()
    setPhase({ k: 'running', done: 0, total: 1, started })
    try {
      await document.fonts.ready
      await preloadAssets(timeline, project.style.font)
      let lastUi = 0
      const result = await exportVideo(stage, timeline, {
        fps: project.export.fps,
        signal: ctrl.signal,
        onProgress: (done, total) => {
          const now = performance.now()
          if (now - lastUi > 80 || done === total) {
            lastUi = now
            setPhase({ k: 'running', done, total, started })
          }
        },
      })
      setPhase({ k: 'done', result, url: URL.createObjectURL(result.blob), secs: (performance.now() - started) / 1000 })
    } catch (e) {
      if ((e as DOMException)?.name === 'AbortError') setPhase({ k: 'setup' })
      else setPhase({ k: 'error', message: e instanceof Error ? e.message : String(e) })
    }
  }

  const running = phase.k === 'running'

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-6 backdrop-blur-sm">
      <div className="w-full max-w-[440px] overflow-hidden rounded-3xl border border-ink-700 bg-ink-900 shadow-2xl shadow-black/60">
        <div className="flex items-center justify-between px-6 pt-5">
          <h2 className="text-[17px] font-semibold text-white">Export video</h2>
          {!running && (
            <button onClick={onClose} className="rounded-full p-1.5 text-ink-400 hover:bg-white/[0.06] hover:text-white" aria-label="Close">
              <IconX className="h-4 w-4" />
            </button>
          )}
        </div>

        {phase.k === 'setup' && (
          <div className="space-y-5 px-6 pb-6 pt-4">
            <div className="space-y-2">
              <div className="text-[12px] font-medium text-ink-300">Format</div>
              <Segmented
                value={project.export.aspect}
                onChange={onAspect}
                options={[
                  { value: '9:16', label: '1080×1920' },
                  { value: '1:1', label: '1080×1080' },
                  { value: '16:9', label: '1920×1080' },
                ]}
              />
              <div className="text-[11px] text-ink-400">{ASPECT_LABEL[project.export.aspect]}</div>
            </div>
            <div className="space-y-2">
              <div className="text-[12px] font-medium text-ink-300">Frame rate</div>
              <Segmented value={project.export.fps} onChange={onFps} options={[{ value: 30, label: '30 fps' }, { value: 60, label: '60 fps' }]} />
            </div>
            <div className="grid grid-cols-3 gap-2 rounded-2xl bg-ink-850 p-3 text-center ring-1 ring-ink-700/60">
              <Stat label="Resolution" value={`${w}×${h}`} />
              <Stat label="Duration" value={`${secs.toFixed(1)} s`} />
              <Stat label="Frames" value={String(Math.ceil(secs * project.export.fps) + 1)} />
            </div>
            <p className="text-[11px] leading-relaxed text-ink-400">
              Every frame is rendered individually, so the video is perfectly smooth even if your computer is slow. Keep this tab open while exporting.
            </p>
            <button
              onClick={start}
              disabled={timeline.legs.length === 0}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-accent text-[14px] font-semibold text-white shadow-lg shadow-accent/25 transition hover:brightness-110 disabled:opacity-40"
            >
              Start export
            </button>
            {timeline.legs.length === 0 && <p className="text-center text-[11px] text-ink-400">Add at least two stops to export a video.</p>}
          </div>
        )}

        {phase.k === 'running' && (
          <div className="space-y-4 px-6 pb-6 pt-5">
            <div className="flex items-center gap-2 text-[13px] text-ink-300">
              <IconSpinner className="h-4 w-4 text-accent" />
              Rendering frame {phase.done} of {phase.total}
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-ink-700">
              <div className="h-full rounded-full bg-accent transition-[width] duration-100" style={{ width: `${(phase.done / phase.total) * 100}%` }} />
            </div>
            <div className="flex justify-between text-[11px] tabular-nums text-ink-400">
              <span>{Math.round((phase.done / phase.total) * 100)}%</span>
              <span>{eta(phase)}</span>
            </div>
            <button
              onClick={() => abortRef.current?.abort()}
              className="h-10 w-full rounded-xl bg-white/[0.06] text-[13px] font-semibold text-white ring-1 ring-white/10 hover:bg-white/[0.1]"
            >
              Cancel
            </button>
          </div>
        )}

        {phase.k === 'done' && (
          <div className="space-y-4 px-6 pb-6 pt-4">
            <video
              src={phase.url}
              controls
              autoPlay
              muted
              loop
              playsInline
              className="mx-auto max-h-[46vh] rounded-xl bg-black"
              style={{ aspectRatio: `${phase.result.width}/${phase.result.height}` }}
            />
            <div className="text-center text-[12px] text-ink-400">
              {phase.result.width}×{phase.result.height} · {phase.result.ext.toUpperCase()} · {(phase.result.blob.size / 1e6).toFixed(1)} MB · rendered in {phase.secs.toFixed(0)} s
            </div>
            <a
              href={phase.url}
              download={`${fileName}.${phase.result.ext}`}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-accent text-[14px] font-semibold text-white shadow-lg shadow-accent/25 transition hover:brightness-110"
            >
              <IconDownload className="h-4 w-4" /> Download video
            </a>
            <button onClick={() => setPhase({ k: 'setup' })} className="h-9 w-full text-[12px] font-medium text-ink-400 hover:text-white">
              Export again
            </button>
          </div>
        )}

        {phase.k === 'error' && (
          <div className="space-y-4 px-6 pb-6 pt-4">
            <p className="rounded-xl bg-red-500/10 p-3 text-[13px] text-red-300 ring-1 ring-red-500/20">Export failed: {phase.message}</p>
            <button onClick={() => setPhase({ k: 'setup' })} className="h-10 w-full rounded-xl bg-white/[0.06] text-[13px] font-semibold text-white ring-1 ring-white/10">
              Try again
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-[13px] font-semibold tabular-nums text-white">{value}</div>
      <div className="text-[10px] uppercase tracking-wider text-ink-400">{label}</div>
    </div>
  )
}

function eta(p: { done: number; total: number; started: number }) {
  if (p.done < 5) return 'Estimating time…'
  const el = (performance.now() - p.started) / 1000
  const rem = (el / p.done) * (p.total - p.done)
  return rem > 60 ? `About ${Math.ceil(rem / 60)} min left` : `About ${Math.ceil(rem)} s left`
}
