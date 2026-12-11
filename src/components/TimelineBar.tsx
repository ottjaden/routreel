import { useRef } from 'react'
import type { Player } from '../engine/player'
import { usePlayerState } from '../engine/player'
import type { Timeline } from '../engine/timeline'
import { IconPause, IconPlay, IconRestart } from '../icons/ui'
import { VehicleIcon } from '../icons/vehicles'

const fmt = (ms: number) => {
  const s = Math.max(0, ms) / 1000
  return `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`
}

export function TimelineBar({ player, timeline }: { player: Player; timeline: Timeline }) {
  const { time, playing, duration } = usePlayerState(player)
  const trackRef = useRef<HTMLDivElement>(null)
  const wasPlaying = useRef(false)

  const seekFromEvent = (clientX: number) => {
    const r = trackRef.current!.getBoundingClientRect()
    player.seek(((clientX - r.left) / r.width) * duration)
  }

  const pct = duration ? (time / duration) * 100 : 0

  return (
    <div className="flex items-center gap-3 rounded-2xl border border-ink-800 bg-ink-900/90 px-3 py-2.5 shadow-xl shadow-black/30">
      <button
        onClick={() => player.toggle()}
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-ink-950 transition hover:scale-105"
        aria-label={playing ? 'Pause' : 'Play'}
        title={playing ? 'Pause (Space)' : 'Play (Space)'}
      >
        {playing ? <IconPause className="h-4 w-4" /> : <IconPlay className="ml-0.5 h-4 w-4" />}
      </button>
      <button
        onClick={() => player.restart()}
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-ink-300 transition hover:bg-white/[0.06] hover:text-white"
        aria-label="Restart"
        title="Restart"
      >
        <IconRestart className="h-4 w-4" />
      </button>

      <div
        ref={trackRef}
        className="group relative h-9 flex-1 cursor-pointer touch-none select-none"
        onPointerDown={(e) => {
          wasPlaying.current = player.playing
          player.pause()
          e.currentTarget.setPointerCapture(e.pointerId)
          seekFromEvent(e.clientX)
        }}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) seekFromEvent(e.clientX)
        }}
        onPointerUp={(e) => {
          e.currentTarget.releasePointerCapture(e.pointerId)
          if (wasPlaying.current) player.play()
        }}
        role="slider"
        aria-label="Timeline"
        aria-valuemin={0}
        aria-valuemax={Math.round(duration)}
        aria-valuenow={Math.round(time)}
      >
        {/* leg segments */}
        <div className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 overflow-hidden rounded-full bg-ink-700">
          <div className="absolute inset-y-0 left-0 bg-accent" style={{ width: `${pct}%` }} />
        </div>
        {duration > 0 &&
          timeline.legs.map((l) => (
            <div
              key={l.index}
              className="pointer-events-none absolute top-0 flex -translate-x-1/2 items-center justify-center text-ink-400"
              style={{ left: `${(((l.tStart + l.tEnd) / 2) / duration) * 100}%` }}
            >
              <VehicleIcon mode={l.mode} className="h-2.5 w-2.5 opacity-70" />
            </div>
          ))}
        {duration > 0 &&
          timeline.stops.map((s, i) => (
            <div
              key={i}
              className="pointer-events-none absolute top-1/2 h-2.5 w-0.5 -translate-y-1/2 rounded bg-ink-950/70"
              style={{ left: `${(s.arriveT / duration) * 100}%` }}
            />
          ))}
        <div
          className="pointer-events-none absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow-md shadow-black/50 transition-transform group-hover:scale-110"
          style={{ left: `${pct}%` }}
        />
      </div>

      <div className="w-[86px] shrink-0 text-right font-mono text-[11px] tabular-nums text-ink-400">
        {fmt(time)} / {fmt(duration)}
      </div>
    </div>
  )
}
