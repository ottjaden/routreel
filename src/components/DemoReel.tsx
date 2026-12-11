import { useEffect, useMemo, useRef, useState } from 'react'
import { MapStage } from './MapStage'
import { useLegGeometries } from '../state/useLegGeometries'
import { buildTimeline } from '../engine/timeline'
import { Player } from '../engine/player'
import { sampleProject } from '../lib/sample'
import type { Stage } from '../engine/stage'

/**
 * A live, looping RouteReel animation of the sample trip — the same engine as
 * the editor, so what visitors see is exactly what they will get.
 * Plays only while it is on screen.
 */
export function DemoReel({ width, height }: { width: number; height: number }) {
  const project = useMemo(() => sampleProject(), [])
  const legs = useLegGeometries(project)
  const timeline = useMemo(() => buildTimeline(project, legs), [project, legs])
  const [player] = useState(() => new Player())
  const stage = useRef<Stage | null>(null)
  const box = useRef<HTMLDivElement>(null)
  const visible = useRef(false)

  useEffect(() => {
    player.setDuration(timeline.duration)
    player.seek(0)
  }, [timeline, player])

  // Loop: after the final overview has been on screen for a moment, start again.
  useEffect(() => {
    let timer = 0
    const unsub = player.subscribe(() => {
      if (!player.playing && player.time >= player.duration - 1 && !timer) {
        timer = window.setTimeout(() => {
          timer = 0
          if (visible.current) player.restart()
        }, 2200)
      }
    })
    return () => {
      unsub()
      clearTimeout(timer)
    }
  }, [player])

  useEffect(() => {
    const el = box.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => {
      visible.current = e.isIntersecting
      if (e.isIntersecting) {
        // Give the map a moment to load its first tiles before taking off.
        window.setTimeout(() => visible.current && player.play(), 900)
      } else {
        player.pause()
      }
    }, { threshold: 0.25 })
    io.observe(el)
    return () => {
      io.disconnect()
      player.pause()
    }
  }, [player])

  return (
    <div ref={box} style={{ width, height }}>
      <MapStage project={project} timeline={timeline} player={player} width={width} height={height} stageRef={stage} />
    </div>
  )
}
