import { useEffect, useRef } from 'react'
import 'maplibre-gl/dist/maplibre-gl.css'
import type { Project } from '../types'
import type { Timeline } from '../engine/timeline'
import type { Player } from '../engine/player'
import { Stage } from '../engine/stage'

interface Props {
  project: Project
  timeline: Timeline
  player: Player
  /** On-screen size of the preview frame. */
  width: number
  height: number
  stageRef: React.MutableRefObject<Stage | null>
}

/**
 * The composition is always laid out at the design size (e.g. 540×960) and
 * scaled to fit the preview with a CSS transform, so preview and export are
 * pixel-identical in layout.
 */
export function MapStage({ project, timeline, player, width, height, stageRef }: Props) {
  const mapEl = useRef<HTMLDivElement>(null)
  const overlayEl = useRef<HTMLCanvasElement>(null)
  const bgEl = useRef<HTMLCanvasElement>(null)
  const { w, h } = timeline.design
  const scale = Math.min(width / w, height / h)
  const pr = Math.min(2, Math.max(1, (window.devicePixelRatio || 1) * scale))

  useEffect(() => {
    const stage = new Stage(mapEl.current!, overlayEl.current!, bgEl.current!, project, pr)
    stageRef.current = stage
    return () => {
      stage.destroy()
      stageRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const s = stageRef.current
    if (!s) return
    s.setProject(project)
    s.setTimeline(timeline)
    s.resize()
    s.renderAt(player.time)
  }, [project, timeline, player, stageRef])

  useEffect(() => {
    const s = stageRef.current
    if (!s) return
    s.setPixelRatio(pr)
    s.renderAt(player.time)
  }, [pr, player, stageRef])

  useEffect(() => player.subscribe(() => stageRef.current?.renderAt(player.time)), [player, stageRef])

  return (
    <div style={{ width, height }} className="relative overflow-hidden">
      <div
        style={{ width: w, height: h, transform: `scale(${scale})`, transformOrigin: '0 0' }}
        className="absolute left-0 top-0"
      >
        <canvas ref={bgEl} style={{ width: w, height: h }} className="absolute inset-0" />
        <div className="absolute inset-0">
          <div ref={mapEl} style={{ width: w, height: h }} />
        </div>
        <canvas ref={overlayEl} style={{ width: w, height: h }} className="pointer-events-none absolute inset-0" />
      </div>
    </div>
  )
}
