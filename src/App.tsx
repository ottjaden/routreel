import { useEffect, useMemo, useRef, useState } from 'react'
import { Header } from './components/Header'
import { Sidebar } from './components/Sidebar'
import { MapStage } from './components/MapStage'
import { TimelineBar } from './components/TimelineBar'
import { ExportDialog } from './components/ExportDialog'
import { useProject } from './state/project'
import { useLegGeometries } from './state/useLegGeometries'
import { buildTimeline, DESIGN_SIZE } from './engine/timeline'
import { Player, usePlayerState } from './engine/player'
import type { Stage } from './engine/stage'
import { IconDownload, IconPause, IconPlay } from './icons/ui'

/** Fit a frame of the given aspect ratio into the available stage. */
function useFrameSize(aspect: number) {
  const ref = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ w: 360, h: 640 })
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => {
      const { width, height } = e.contentRect
      let w = width, h = width / aspect
      if (h > height) {
        h = height
        w = height * aspect
      }
      setSize({ w: Math.max(1, Math.floor(w)), h: Math.max(1, Math.floor(h)) })
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [aspect])
  return [ref, size] as const
}

export default function App() {
  const [project, dispatch] = useProject()
  const legs = useLegGeometries(project)
  const design = DESIGN_SIZE[project.export.aspect]
  const [stageRef, frame] = useFrameSize(design.w / design.h)
  const stage = useRef<Stage | null>(null)
  const [exportOpen, setExportOpen] = useState(false)

  // Rebuild the timeline only when something that affects it changes.
  const timeline = useMemo(
    () => buildTimeline(project, legs),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [project.stops, project.export.aspect, project.animation.speed, project.animation.pitch, project.animation.showPhotos, project.animation.namesAtEnd, legs],
  )

  const [player] = useState(() => new Player())
  const { playing } = usePlayerState(player)
  const firstRun = useRef(true)
  useEffect(() => {
    player.setDuration(timeline.duration)
    if (firstRun.current) {
      // Open on the finished overview so the whole route is visible.
      firstRun.current = false
      player.seek(timeline.duration)
    } else if (!player.playing) {
      player.seek(player.time)
    }
  }, [timeline, player])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement
      if (e.code !== 'Space' || el.closest('input, textarea, select, button, [contenteditable]')) return
      e.preventDefault()
      player.toggle()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [player])

  useEffect(() => {
    if (import.meta.env.DEV) (window as unknown as { __rr: unknown }).__rr = { player, stage, timeline }
  }, [player, timeline])

  useEffect(() => {
    document.title = 'Create – RouteReel'
  }, [])

  const openExport = () => {
    player.pause()
    setExportOpen(true)
  }

  return (
    <div className="flex h-full flex-col">
      <Header
        name={project.name}
        onName={(name) => dispatch({ type: 'setName', name })}
        actions={
          <>
            <button
              onClick={() => player.toggle()}
              disabled={timeline.legs.length === 0}
              className="flex h-9 items-center gap-2 rounded-xl bg-white/[0.06] px-3.5 text-[13px] font-semibold text-white ring-1 ring-white/10 transition hover:bg-white/[0.1] disabled:opacity-40"
            >
              {playing ? <IconPause className="h-3.5 w-3.5" /> : <IconPlay className="h-3.5 w-3.5" />}
              {playing ? 'Pause' : 'Play'}
            </button>
            <button
              onClick={openExport}
              disabled={timeline.legs.length === 0}
              className="flex h-9 items-center gap-2 rounded-xl bg-accent px-3.5 text-[13px] font-semibold text-white shadow-lg shadow-accent/20 transition hover:brightness-110 disabled:opacity-40"
            >
              <IconDownload className="h-4 w-4" /> Export
            </button>
          </>
        }
      />
      <div className="flex min-h-0 flex-1">
        <Sidebar project={project} legs={legs} dispatch={dispatch} onExport={openExport} />
        <main className="flex min-w-0 flex-1 flex-col gap-4 bg-[radial-gradient(ellipse_at_center,#17171c_0%,#0b0b0d_70%)] p-6">
          <div ref={stageRef} className="flex min-h-0 min-w-0 flex-1 items-center justify-center">
            <div
              className="relative overflow-hidden rounded-[22px] bg-ink-800 shadow-[0_30px_80px_-20px_rgba(0,0,0,0.8)] ring-[6px] ring-black"
              style={{ width: frame.w, height: frame.h }}
            >
              <MapStage project={project} timeline={timeline} player={player} width={frame.w} height={frame.h} stageRef={stage} />
            </div>
          </div>
          <div className="mx-auto w-full max-w-[760px] shrink-0">
            <TimelineBar player={player} timeline={timeline} />
          </div>
        </main>
      </div>
      {exportOpen && (
        <ExportDialog
          project={project}
          timeline={timeline}
          stageRef={stage}
          onClose={() => setExportOpen(false)}
          onFps={(fps) => dispatch({ type: 'setExport', patch: { fps } })}
          onAspect={(aspect) => dispatch({ type: 'setExport', patch: { aspect } })}
        />
      )}
    </div>
  )
}
