import { useSyncExternalStore } from 'react'

/** Tiny playback clock, independent of React renders. */
export class Player {
  time = 0
  duration = 0
  playing = false
  private raf = 0
  private last = 0
  private listeners = new Set<() => void>()
  private snapshot = { time: 0, playing: false, duration: 0 }

  subscribe = (fn: () => void) => {
    this.listeners.add(fn)
    return () => {
      this.listeners.delete(fn)
    }
  }
  getSnapshot = () => this.snapshot

  private emit() {
    this.snapshot = { time: this.time, playing: this.playing, duration: this.duration }
    this.listeners.forEach((l) => l())
  }

  setDuration(d: number) {
    this.duration = d
    if (this.time > d) this.time = d
    this.emit()
  }

  seek(t: number) {
    this.time = Math.max(0, Math.min(t, this.duration))
    this.emit()
  }

  play() {
    if (this.playing || this.duration <= 0) return
    if (this.time >= this.duration - 1) this.time = 0
    this.playing = true
    this.last = performance.now()
    const tick = (now: number) => {
      if (!this.playing) return
      this.time = Math.min(this.duration, this.time + (now - this.last))
      this.last = now
      if (this.time >= this.duration) this.playing = false
      this.emit()
      if (this.playing) this.raf = requestAnimationFrame(tick)
    }
    this.raf = requestAnimationFrame(tick)
    this.emit()
  }

  pause() {
    this.playing = false
    cancelAnimationFrame(this.raf)
    this.emit()
  }

  toggle() {
    if (this.playing) this.pause()
    else this.play()
  }

  restart() {
    this.pause()
    this.time = 0
    this.play()
  }
}

export function usePlayerState(p: Player) {
  return useSyncExternalStore(p.subscribe, p.getSnapshot)
}
