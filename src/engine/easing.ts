export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
export const clamp01 = (v: number) => clamp(v, 0, 1)
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t

export const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
export const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3)
export const easeInCubic = (t: number) => t * t * t
export const easeOutBack = (t: number) => {
  const c1 = 1.5, c3 = c1 + 1
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2)
}

/** 0→1 as t goes from a to b (clamped, linear). */
export const ramp = (t: number, a: number, b: number) => (b <= a ? (t >= b ? 1 : 0) : clamp01((t - a) / (b - a)))

/** Fade in over [a, a+fin], hold, fade out over [b-fout, b]. */
export const window01 = (t: number, a: number, b: number, fin: number, fout: number) =>
  Math.min(ramp(t, a, a + fin), 1 - ramp(t, b - fout, b))
