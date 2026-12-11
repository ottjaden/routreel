import { useEffect, useRef, useState } from 'react'
import { Header } from './components/Header'
import { Sidebar } from './components/Sidebar'
import { MapView } from './components/MapView'
import { useProject } from './state/project'
import { useLegGeometries } from './state/useLegGeometries'
import { IconDownload, IconPlay } from './icons/ui'
import type { AspectId } from './types'

const ASPECT: Record<AspectId, number> = { '9:16': 9 / 16, '16:9': 16 / 9, '1:1': 1 }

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
      setSize({ w: Math.floor(w), h: Math.floor(h) })
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [aspect])
  return [ref, size] as const
}

export default function App() {
  const [project, dispatch] = useProject()
  const legs = useLegGeometries(project)
  const [stageRef, frame] = useFrameSize(ASPECT[project.export.aspect])

  return (
    <div className="flex h-full flex-col">
      <Header
        name={project.name}
        onName={(name) => dispatch({ type: 'setName', name })}
        actions={
          <>
            <button
              disabled
              className="flex h-9 items-center gap-2 rounded-xl bg-white/[0.06] px-3.5 text-[13px] font-semibold text-white ring-1 ring-white/10 transition hover:bg-white/[0.1] disabled:opacity-50"
            >
              <IconPlay className="h-3.5 w-3.5" /> Play
            </button>
            <button
              disabled
              className="flex h-9 items-center gap-2 rounded-xl bg-accent px-3.5 text-[13px] font-semibold text-white shadow-lg shadow-accent/20 transition hover:brightness-110 disabled:opacity-50"
            >
              <IconDownload className="h-4 w-4" /> Export
            </button>
          </>
        }
      />
      <div className="flex min-h-0 flex-1">
        <Sidebar project={project} legs={legs} dispatch={dispatch} />
        <main className="flex min-w-0 flex-1 flex-col bg-[radial-gradient(ellipse_at_center,#17171c_0%,#0b0b0d_70%)]">
          <div className="flex min-h-0 flex-1 p-8">
            <div ref={stageRef} className="flex min-h-0 min-w-0 flex-1 items-center justify-center">
              <div
                className="relative overflow-hidden rounded-[22px] bg-ink-800 shadow-[0_30px_80px_-20px_rgba(0,0,0,0.8)] ring-[6px] ring-black"
                style={{ width: frame.w, height: frame.h }}
              >
                <MapView project={project} legs={legs} width={frame.w} height={frame.h} />
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  )
}
