import type { AnimationSettings, LngLat, StyleSettings } from '../types'
import { VEHICLE_PATHS } from '../icons/vehicles'
import type { FrameState } from './renderState'
import { pointAt } from './renderState'
import type { Timeline } from './timeline'
import { clamp01, easeOutBack, easeOutCubic, lerp } from './easing'
import { FONT_STACK, getFlag, getPhoto } from './assets'

export interface DrawEnv {
  W: number
  H: number
  project: (ll: LngLat) => { x: number; y: number }
  /** True if the point is on the far side of the globe. */
  occluded: (ll: LngLat) => boolean
  mapCanvas?: HTMLCanvasElement | null
  mapPixelRatio: number
  style: StyleSettings
  anim: AnimationSettings
  /** Is the base map dark (satellite / dark)? */
  darkMap: boolean
  attribution: string
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const hexToRgb = (hex: string) => {
  const h = hex.replace('#', '')
  const v = h.length === 3 ? h.split('').map((c) => c + c).join('') : h.padEnd(6, '0')
  const n = parseInt(v.slice(0, 6), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255] as const
}
const rgba = (hex: string, a: number) => {
  const [r, g, b] = hexToRgb(hex)
  return `rgba(${r},${g},${b},${a})`
}
const luminance = (hex: string) => {
  const [r, g, b] = hexToRgb(hex).map((c) => {
    const s = c / 255
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4)
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + rr, y)
  ctx.arcTo(x + w, y, x + w, y + h, rr)
  ctx.arcTo(x + w, y + h, x, y + h, rr)
  ctx.arcTo(x, y + h, x, y, rr)
  ctx.arcTo(x, y, x + w, y, rr)
  ctx.closePath()
}

// One small, pre-blurred copy of the map per frame; every glass panel samples it.
// (Reading a WebGL canvas is expensive, so it happens once per frame only.)
const FROST_DOWNSCALE = 4
let frostCanvas: HTMLCanvasElement | null = null
let frostReady = false

function prepareFrost(env: DrawEnv) {
  frostReady = false
  const mc = env.mapCanvas
  if (!mc || mc.width === 0) return
  const w = Math.max(1, Math.round(env.W / FROST_DOWNSCALE))
  const h = Math.max(1, Math.round(env.H / FROST_DOWNSCALE))
  if (!frostCanvas) frostCanvas = document.createElement('canvas')
  if (frostCanvas.width !== w || frostCanvas.height !== h) {
    frostCanvas.width = w
    frostCanvas.height = h
  }
  const fctx = frostCanvas.getContext('2d')!
  fctx.clearRect(0, 0, w, h)
  if (typeof fctx.filter === 'string') fctx.filter = 'blur(2.5px) saturate(1.3)'
  fctx.drawImage(mc, 0, 0, w, h)
  fctx.filter = 'none'
  frostReady = true
}

/** Frosted-glass backdrop: blurred copy of the map behind a rounded rect. */
function frost(ctx: CanvasRenderingContext2D, _env: DrawEnv, x: number, y: number, w: number, h: number, r: number) {
  if (!frostReady || !frostCanvas) return
  const k = FROST_DOWNSCALE
  ctx.save()
  roundRect(ctx, x, y, w, h, r)
  ctx.clip()
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(frostCanvas, x / k, y / k, w / k, h / k, x, y, w, h)
  ctx.restore()
}

type Glass = 'dark' | 'light'
function glassFor(env: DrawEnv): Glass {
  if (env.style.labelStyle === 'light') return 'light'
  if (env.style.labelStyle === 'dark') return 'dark'
  return env.darkMap ? 'dark' : 'light'
}

function panel(ctx: CanvasRenderingContext2D, env: DrawEnv, x: number, y: number, w: number, h: number, r: number, glass: Glass, alpha = 1) {
  ctx.save()
  ctx.globalAlpha *= alpha
  if (glass === 'dark') {
    frost(ctx, env, x, y, w, h, r)
    roundRect(ctx, x, y, w, h, r)
    ctx.fillStyle = 'rgba(14,18,26,0.46)'
    ctx.shadowColor = 'rgba(0,0,0,0.25)'
    ctx.shadowBlur = 16
    ctx.shadowOffsetY = 4
    ctx.fill()
    ctx.shadowColor = 'transparent'
    ctx.lineWidth = 1
    ctx.strokeStyle = 'rgba(255,255,255,0.16)'
    ctx.stroke()
  } else {
    roundRect(ctx, x, y, w, h, r)
    ctx.fillStyle = 'rgba(255,255,255,0.95)'
    ctx.shadowColor = 'rgba(16,24,40,0.22)'
    ctx.shadowBlur = 18
    ctx.shadowOffsetY = 5
    ctx.fill()
  }
  ctx.restore()
}

// ---------------------------------------------------------------------------
// Background behind the globe (visible when zoomed far out)
// ---------------------------------------------------------------------------

export function drawSpace(ctx: CanvasRenderingContext2D, W: number, H: number, dark: boolean) {
  const g = ctx.createRadialGradient(W / 2, H * 0.55, 0, W / 2, H * 0.55, Math.max(W, H) * 0.8)
  if (dark) {
    g.addColorStop(0, '#0f1b33')
    g.addColorStop(1, '#03050b')
  } else {
    g.addColorStop(0, '#e9eef5')
    g.addColorStop(1, '#c9d3df')
  }
  ctx.fillStyle = g
  ctx.fillRect(0, 0, W, H)
  if (!dark) return
  // Deterministic star field.
  let seed = 7
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  for (let i = 0; i < 140; i++) {
    const x = rnd() * W, y = rnd() * H, r = rnd() * 0.9 + 0.2
    ctx.fillStyle = `rgba(255,255,255,${0.15 + rnd() * 0.5})`
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fill()
  }
}

// ---------------------------------------------------------------------------
// Route lines
// ---------------------------------------------------------------------------

type Pt = { x: number; y: number }

/** Screen polyline(s) of the drawn part of a leg, split where it goes behind the globe. */
function legScreenPath(tl: Timeline, legIndex: number, progress: number, env: DrawEnv): Pt[][] {
  const leg = tl.legs[legIndex]
  const d = progress * leg.lengthKm
  const segs: Pt[][] = []
  let cur: Pt[] = []
  let last: Pt | null = null
  const add = (ll: LngLat, force: boolean) => {
    if (env.occluded(ll)) {
      if (cur.length > 1) segs.push(cur)
      cur = []
      last = null
      return
    }
    const p = env.project(ll)
    if (force || !last || Math.abs(p.x - last.x) + Math.abs(p.y - last.y) > 0.75) {
      cur.push(p)
      last = p
    }
  }
  for (let i = 0; i < leg.coords.length && leg.cum[i] < d; i++) add(leg.coords[i], false)
  add(pointAt(leg, d), true)
  if (cur.length > 1) segs.push(cur)
  return segs
}

function strokePath(ctx: CanvasRenderingContext2D, segs: Pt[][]) {
  ctx.beginPath()
  for (const pts of segs) pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)))
  ctx.stroke()
}

function drawLines(ctx: CanvasRenderingContext2D, tl: Timeline, fs: FrameState, env: DrawEnv) {
  const { lineColor, lineWidth: w, dashed, trainTicks } = env.style
  ctx.save()
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  for (const leg of tl.legs) {
    const prog = fs.legProgress[leg.index]
    if (prog <= 0) continue
    const segs = legScreenPath(tl, leg.index, prog, env)
    if (!segs.length) continue
    const isDashed = dashed && (leg.mode === 'plane' || leg.mode === 'boat')

    // Soft contrast casing
    ctx.setLineDash(isDashed ? [w * 2.4, w * 2] : [])
    ctx.strokeStyle = env.darkMap ? 'rgba(0,0,0,0.28)' : 'rgba(255,255,255,0.9)'
    ctx.lineWidth = w + (env.darkMap ? 3 : 3.5)
    strokePath(ctx, segs)

    // Main line with a gentle glow
    ctx.shadowColor = rgba(lineColor, env.darkMap ? 0.75 : 0.35)
    ctx.shadowBlur = env.darkMap ? 10 : 4
    ctx.strokeStyle = lineColor
    ctx.lineWidth = w
    strokePath(ctx, segs)
    ctx.shadowColor = 'transparent'
    ctx.setLineDash([])

    if (leg.mode === 'train' && trainTicks) {
      ctx.strokeStyle = lineColor
      ctx.lineWidth = Math.max(1.5, w * 0.6)
      ctx.lineCap = 'butt'
      const spacing = 11 + w * 1.5
      const half = w * 1.6 + 1.5
      for (const pts of segs) {
      let acc = spacing / 2
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1], b = pts[i]
        const seg = Math.hypot(b.x - a.x, b.y - a.y)
        if (seg === 0) continue
        const ux = (b.x - a.x) / seg, uy = (b.y - a.y) / seg
        while (acc <= seg) {
          const x = a.x + ux * acc, y = a.y + uy * acc
          ctx.beginPath()
          ctx.moveTo(x - uy * half, y + ux * half)
          ctx.lineTo(x + uy * half, y - ux * half)
          ctx.stroke()
          acc += spacing
        }
        acc -= seg
      }
      }
      ctx.lineCap = 'round'
    }
  }
  ctx.restore()
}

// ---------------------------------------------------------------------------
// Pins
// ---------------------------------------------------------------------------

function drawPins(ctx: CanvasRenderingContext2D, fs: FrameState, env: DrawEnv) {
  for (const l of fs.labels) {
    if (env.occluded(l.track.lngLat)) continue
    const p = env.project(l.track.lngLat)
    const a = easeOutBack(clamp01(l.pin))
    ctx.save()
    ctx.globalAlpha = clamp01(l.pin * 1.5)
    // Highlight halo
    if (l.highlight > 0) {
      ctx.fillStyle = rgba(env.style.lineColor, 0.28 * l.highlight)
      ctx.beginPath()
      ctx.arc(p.x, p.y, 13 * l.highlight, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.shadowColor = 'rgba(0,0,0,0.35)'
    ctx.shadowBlur = 6
    ctx.shadowOffsetY = 1.5
    ctx.fillStyle = '#fff'
    ctx.beginPath()
    ctx.arc(p.x, p.y, 6.2 * a, 0, Math.PI * 2)
    ctx.fill()
    ctx.shadowColor = 'transparent'
    ctx.fillStyle = env.style.lineColor
    ctx.beginPath()
    ctx.arc(p.x, p.y, 3.4 * a, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }
}

// ---------------------------------------------------------------------------
// Labels
// ---------------------------------------------------------------------------

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
export function formatDate(iso?: string) {
  if (!iso) return ''
  const [y, m, d] = iso.split('-').map(Number)
  if (!y || !m) return ''
  return `${MONTHS[m - 1]} ${d}, ${y}`
}

function drawFlag(ctx: CanvasRenderingContext2D, code: string | undefined, x: number, y: number, w: number, h: number) {
  const img = getFlag(code)
  if (!img) return false
  ctx.save()
  roundRect(ctx, x, y, w, h, 3)
  ctx.clip()
  ctx.drawImage(img, x, y, w, h)
  ctx.restore()
  roundRect(ctx, x, y, w, h, 3)
  ctx.strokeStyle = 'rgba(0,0,0,0.18)'
  ctx.lineWidth = 0.75
  ctx.stroke()
  return true
}

type Rect = { x: number; y: number; w: number; h: number }
const overlap = (a: Rect, b: Rect) =>
  Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y))

function drawLabels(ctx: CanvasRenderingContext2D, fs: FrameState, env: DrawEnv) {
  const font = FONT_STACK[env.style.font]
  const glass = glassFor(env)
  const accent = env.style.lineColor
  const accentText = luminance(accent) > 0.45 ? '#0c1016' : '#ffffff'
  const baseText = glass === 'dark' ? '#ffffff' : '#12151b'
  const nameSize = 16
  const M = 8

  // 1) Measure every label.
  const items = fs.labels.filter((l) => l.appear > 0 && !env.occluded(l.track.lngLat)).map((l, order) => {
    const { track } = l
    const p = env.project(track.lngLat)
    const hl = easeOutCubic(l.highlight)
    const date = env.anim.showDates ? formatDate(track.date) : ''
    ctx.font = `600 ${nameSize}px ${font}`
    const nameW = ctx.measureText(track.name).width
    ctx.font = `500 11px ${font}`
    const dateW = date ? ctx.measureText(date).width : 0
    const hasFlag = !!getFlag(track.countryCode)
    const flagW = hasFlag ? 21 : 0
    const gap = hasFlag ? 8 : 0
    const w = flagW + gap + Math.max(nameW, dateW * hl) + 22
    const h = 32 + (date ? 14 * hl : 0)
    // Places outside the frame fade out instead of sticking to the edge.
    const off = Math.max(0, -p.x, p.x - env.W, -p.y, p.y - env.H)
    const fade = 1 - clamp01(off / 30)
    return { l, p, hl, date, hasFlag, w, h, order, rect: null as Rect | null, fade, anchorX: p.x }
  })

  // 2) Greedy placement: the active label first, then the most recently revealed.
  const pins: Rect[] = items.map((it) => ({ x: it.p.x - 7, y: it.p.y - 7, w: 14, h: 14 }))
  const placed: Rect[] = []
  const prio = [...items].sort((a, b) => b.hl - a.hl || b.l.track.revealT - a.l.track.revealT)
  for (const it of prio) {
    const side = it.l.track.side
    const cands: { r: Rect; ax: number }[] = []
    const mk = (kind: 'r' | 'l' | 'u' | 'd') => {
      let x: number, y: number, ax: number
      if (kind === 'r' || kind === 'l') {
        const sd = kind === 'r' ? 1 : -1
        ax = it.p.x + sd * 13
        x = sd > 0 ? ax : ax - it.w
        y = it.p.y - it.h / 2
      } else {
        ax = it.p.x
        x = it.p.x - it.w / 2
        y = kind === 'u' ? it.p.y - 12 - it.h : it.p.y + 12
      }
      x = Math.max(M, Math.min(env.W - M - it.w, x))
      y = Math.max(M + 50, Math.min(env.H - M - it.h - 14, y))
      cands.push({ r: { x, y, w: it.w, h: it.h }, ax })
    }
    const order: ('r' | 'l' | 'u' | 'd')[] = side > 0 ? ['r', 'l', 'u', 'd'] : ['l', 'r', 'u', 'd']
    order.forEach(mk)
    let best = cands[0], bestScore = Infinity
    for (const c of cands) {
      let score = 0
      for (const r of placed) score += overlap(c.r, r)
      for (const r of pins) score += overlap(c.r, r) * 0.6
      if (score < bestScore - 0.5) {
        best = c
        bestScore = score
      }
      if (score <= 0.5) break
    }
    it.rect = best.r
    it.anchorX = best.ax
    // Labels that still collide fade out gracefully (never the active one).
    if (it.hl < 0.5) it.fade *= 1 - clamp01((bestScore / (it.w * it.h)) * 2.5)
    if (it.fade > 0.05) placed.push(best.r)
  }

  // 3) Draw (non-highlighted first so the active one sits on top).
  const drawOrder = [...items].sort((a, b) => a.hl - b.hl || a.order - b.order)
  for (const it of drawOrder) {
    const { l, p, hl, date, hasFlag } = it
    const { x, y, w, h } = it.rect!
    const { track } = l
    const appear = clamp01(l.appear)
    if (it.fade <= 0.01) continue
    const sc = lerp(0.88, 1, easeOutBack(appear))
    const ox = it.anchorX
    ctx.save()
    ctx.globalAlpha = easeOutCubic(appear) * it.fade
    ctx.translate(ox, p.y + 6 * (1 - easeOutCubic(appear)))
    ctx.scale(sc, sc)
    ctx.translate(-ox, -p.y)

    panel(ctx, env, x, y, w, h, 16, glass)
    if (hl > 0) {
      ctx.save()
      ctx.globalAlpha *= hl
      roundRect(ctx, x, y, w, h, 16)
      ctx.fillStyle = rgba(accent, 0.92)
      ctx.fill()
      ctx.restore()
    }

    const cy = y + 16
    let cx = x + 11
    if (hasFlag) {
      drawFlag(ctx, track.countryCode, cx, cy - 7.9, 21, 15.75)
      cx += 29
    }
    ctx.textBaseline = 'middle'
    ctx.font = `600 ${nameSize}px ${font}`
    ctx.fillStyle = hl > 0.5 ? accentText : baseText
    ctx.fillText(track.name, cx, cy + 0.5)
    if (date && hl > 0) {
      ctx.globalAlpha *= hl * 0.8
      ctx.font = `500 11px ${font}`
      ctx.fillStyle = accentText
      ctx.fillText(date, cx, cy + 15)
    }
    ctx.restore()
  }
}

// ---------------------------------------------------------------------------
// "+485 km" under the destination on arrival
// ---------------------------------------------------------------------------

function drawLegDistance(ctx: CanvasRenderingContext2D, fs: FrameState, env: DrawEnv) {
  const d = fs.legDistance
  if (!d || env.occluded(d.lngLat)) return
  const p = env.project(d.lngLat)
  const a = clamp01(d.appear)
  const font = FONT_STACK[env.style.font]
  const kmText = `+${Math.round(d.km * easeOutCubic(clamp01(a * 1.4))).toLocaleString('en-US')}`
  ctx.save()
  ctx.globalAlpha = easeOutCubic(a)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'
  const y = Math.min(env.H - 30, p.y + 52) + 8 * (1 - easeOutCubic(a))
  ctx.font = `800 21px ${font}`
  const w = ctx.measureText(kmText).width
  ctx.font = `700 11px ${font}`
  const uw = ctx.measureText(' km').width
  const x0 = Math.max(10 + (w + uw) / 2, Math.min(env.W - 10 - (w + uw) / 2, p.x))
  ctx.shadowColor = env.darkMap ? 'rgba(0,0,0,0.6)' : 'rgba(255,255,255,0.9)'
  ctx.shadowBlur = 8
  ctx.fillStyle = env.darkMap ? '#ffffff' : '#12151b'
  ctx.font = `800 21px ${font}`
  ctx.textAlign = 'left'
  ctx.fillText(kmText, x0 - (w + uw) / 2, y)
  ctx.font = `700 11px ${font}`
  ctx.globalAlpha *= 0.8
  ctx.fillText(' km', x0 - (w + uw) / 2 + w, y)
  ctx.restore()
}

// ---------------------------------------------------------------------------
// Photos (polaroid cards)
// ---------------------------------------------------------------------------

function drawPhotos(ctx: CanvasRenderingContext2D, fs: FrameState, env: DrawEnv) {
  const font = FONT_STACK[env.style.font]
  for (const ph of fs.photos) {
    const img = getPhoto(ph.src)
    if (!img || env.occluded(ph.lngLat)) continue
    const p = env.project(ph.lngLat)
    const cardW = 150, imgS = 134, cardH = imgS + 8 + 30
    let cx = p.x + ph.side * (cardW / 2 + 22)
    let cy = p.y - cardH / 2 - 26
    cx = Math.max(cardW / 2 + 14, Math.min(env.W - cardW / 2 - 14, cx))
    cy = Math.max(cardH / 2 + 60, Math.min(env.H - cardH / 2 - 24, cy))
    const a = clamp01(ph.appear)
    ctx.save()
    ctx.globalAlpha = easeOutCubic(a)
    ctx.translate(cx, cy + 14 * (1 - easeOutCubic(a)))
    ctx.rotate((ph.side > 0 ? 4 : -4) * (Math.PI / 180))
    const s = lerp(0.82, 1, easeOutBack(a))
    ctx.scale(s, s)
    roundRect(ctx, -cardW / 2, -cardH / 2, cardW, cardH, 6)
    ctx.fillStyle = '#fdfcf9'
    ctx.shadowColor = 'rgba(0,0,0,0.38)'
    ctx.shadowBlur = 22
    ctx.shadowOffsetY = 8
    ctx.fill()
    ctx.shadowColor = 'transparent'
    // cover-crop the image
    const ir = img.naturalWidth / img.naturalHeight
    let sw = img.naturalWidth, sh = img.naturalHeight, sx = 0, sy = 0
    if (ir > 1) {
      sw = sh
      sx = (img.naturalWidth - sw) / 2
    } else {
      sh = sw
      sy = (img.naturalHeight - sh) / 2
    }
    const ix = -imgS / 2, iy = -cardH / 2 + 8
    ctx.save()
    roundRect(ctx, ix, iy, imgS, imgS, 3)
    ctx.clip()
    ctx.drawImage(img, sx, sy, sw, sh, ix, iy, imgS, imgS)
    ctx.restore()
    ctx.fillStyle = '#2a2d33'
    ctx.font = `600 13px ${font}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(ph.name, 0, iy + imgS + 15, cardW - 16)
    ctx.restore()
  }
}

// ---------------------------------------------------------------------------
// Vehicle
// ---------------------------------------------------------------------------

// Detailed top-down airliner (64×64, nose up) – original artwork.
const PLANE = {
  body: new Path2D('M32 2.5c2.4 0 3.7 3.4 3.7 7.6v38.2c0 4.3-1.4 8.4-3.7 12.2-2.3-3.8-3.7-7.9-3.7-12.2V10.1c0-4.2 1.3-7.6 3.7-7.6z'),
  wings: new Path2D('M35.6 23.2 61 36.6c.6.3 1 1 1 1.7v1.6c0 .5-.5.9-1 .7L35.6 34.4zM28.4 23.2 3 36.6c-.6.3-1 1-1 1.7v1.6c0 .5.5.9 1 .7l25.4-6.2z'),
  tail: new Path2D('M35.2 49.2 46 55.6c.4.2.6.6.6 1v1.3c0 .4-.4.7-.8.6l-10.8-3.1zM28.8 49.2 18 55.6c-.4.2-.6.6-.6 1v1.3c0 .4.4.7.8.6l10.8-3.1z'),
  engines: new Path2D('M43 28.2h3.4c.5 0 .9.4.9.9v6.8c0 .5-.4.9-.9.9H43c-.5 0-.9-.4-.9-.9v-6.8c0-.5.4-.9.9-.9zM17.6 28.2H21c.5 0 .9.4.9.9v6.8c0 .5-.4.9-.9.9h-3.4c-.5 0-.9-.4-.9-.9v-6.8c0-.5.4-.9.9-.9z'),
  cockpit: new Path2D('M30.1 9.6c.9-1.4 2.9-1.4 3.8 0l-.4 1.6c-1-.6-2-.6-3 0z'),
}

function drawPlane(ctx: CanvasRenderingContext2D, size: number, lift: number) {
  const k = size / 64
  // Shadow on the ground: drifts away while climbing, comes back on descent.
  ctx.save()
  const off = 3 + 26 * lift
  ctx.translate(off * 0.55, off)
  ctx.scale(k * (1 - 0.12 * lift), k * (1 - 0.12 * lift))
  ctx.translate(-32, -32)
  ctx.fillStyle = `rgba(0,0,0,${0.34 - 0.14 * lift})`
  ctx.filter = `blur(${(1.5 + 4 * lift) / k}px)`
  ctx.fill(PLANE.wings)
  ctx.fill(PLANE.body)
  ctx.fill(PLANE.tail)
  ctx.filter = 'none'
  ctx.restore()

  ctx.save()
  ctx.scale(k, k)
  ctx.translate(-32, -32)
  ctx.lineWidth = 0.7
  ctx.strokeStyle = 'rgba(30,40,55,0.35)'
  const wingGrad = ctx.createLinearGradient(0, 24, 0, 42)
  wingGrad.addColorStop(0, '#ffffff')
  wingGrad.addColorStop(1, '#d6dde6')
  ctx.fillStyle = wingGrad
  ctx.fill(PLANE.wings)
  ctx.stroke(PLANE.wings)
  ctx.fill(PLANE.tail)
  ctx.stroke(PLANE.tail)
  ctx.fillStyle = '#aab5c2'
  ctx.fill(PLANE.engines)
  const bodyGrad = ctx.createLinearGradient(28, 0, 36, 0)
  bodyGrad.addColorStop(0, '#e4e9ef')
  bodyGrad.addColorStop(0.45, '#ffffff')
  bodyGrad.addColorStop(1, '#cfd7e0')
  ctx.fillStyle = bodyGrad
  ctx.fill(PLANE.body)
  ctx.stroke(PLANE.body)
  ctx.fillStyle = '#2b3645'
  ctx.fill(PLANE.cockpit)
  ctx.restore()
}

const iconPaths = new Map<string, Path2D>()
function iconPath(mode: keyof typeof VEHICLE_PATHS) {
  let p = iconPaths.get(mode)
  if (!p) iconPaths.set(mode, (p = new Path2D(VEHICLE_PATHS[mode].d)))
  return p
}

function drawGroundVehicle(ctx: CanvasRenderingContext2D, mode: keyof typeof VEHICLE_PATHS, size: number) {
  const k = size / 24
  const path = iconPath(mode)
  ctx.save()
  ctx.scale(k, k)
  ctx.translate(-12, -12)
  // Dark silhouette (fills the "windows"), then the white body on top.
  ctx.shadowColor = 'rgba(0,0,0,0.45)'
  ctx.shadowBlur = 5 / k
  ctx.shadowOffsetY = 1.5 / k
  ctx.fillStyle = '#1d2530'
  ctx.lineJoin = 'round'
  ctx.strokeStyle = '#1d2530'
  ctx.lineWidth = 1.6
  ctx.stroke(path)
  ctx.fill(path, 'nonzero')
  ctx.shadowColor = 'transparent'
  ctx.fillStyle = '#ffffff'
  ctx.fill(path, VEHICLE_PATHS[mode].rule)
  ctx.restore()
}

function drawVehicle(ctx: CanvasRenderingContext2D, fs: FrameState, env: DrawEnv) {
  const v = fs.vehicle
  if (!v || env.occluded(v.pos)) return
  const p = env.project(v.pos)
  const a = env.project(v.ahead)
  const b = env.project(v.behind)
  let dx = a.x - b.x, dy = a.y - b.y
  if (Math.hypot(dx, dy) < 1e-3) {
    dx = 0
    dy = -1
  }
  const angle = Math.atan2(dy, dx) + Math.PI / 2
  const vs = env.style.vehicleSize
  ctx.save()
  ctx.globalAlpha = v.opacity
  ctx.translate(p.x, p.y)
  ctx.rotate(angle)
  const pop = lerp(0.6, 1, v.opacity)
  if (v.mode === 'plane') drawPlane(ctx, 58 * vs * pop * (1 + 0.32 * v.lift), v.lift)
  else drawGroundVehicle(ctx, v.mode, (v.mode === 'walk' ? 26 : 32) * vs * pop)
  ctx.restore()
}

// ---------------------------------------------------------------------------
// HUD: counter, end card, attribution
// ---------------------------------------------------------------------------

const fmtKm = (km: number) => `${Math.round(km).toLocaleString('en-US')} km`

function drawCounter(ctx: CanvasRenderingContext2D, fs: FrameState, env: DrawEnv) {
  const c = fs.counter
  if (!c || !env.anim.showCounter) return
  const font = FONT_STACK[env.style.font]
  const glass = glassFor(env)
  const text = glass === 'dark' ? '#fff' : '#12151b'
  const sub = glass === 'dark' ? 'rgba(255,255,255,0.7)' : 'rgba(18,21,27,0.6)'
  const kmStr = fmtKm(c.km)
  const ctryStr = `${c.countries} ${c.countries === 1 ? 'country' : 'countries'}`
  ctx.font = `700 15px ${font}`
  // Reserve width for the widest number so the pill doesn't wobble.
  const kmW = Math.max(ctx.measureText(kmStr).width, ctx.measureText(fmtKm(c.km < 1000 ? 999 : c.km < 10000 ? 9999 : 99999)).width)
  ctx.font = `500 13px ${font}`
  const cW = ctx.measureText(ctryStr).width
  const w = 18 + kmW + 25 + cW + 18
  const h = 34
  const x = (env.W - w) / 2
  const y = 22 - 8 * (1 - c.opacity)
  ctx.save()
  ctx.globalAlpha = c.opacity
  panel(ctx, env, x, y, w, h, h / 2, glass)
  ctx.textBaseline = 'middle'
  ctx.font = `700 15px ${font}`
  ctx.fillStyle = text
  ctx.textAlign = 'right'
  ctx.fillText(kmStr, x + 18 + kmW, y + h / 2 + 0.5)
  ctx.textAlign = 'left'
  ctx.fillStyle = sub
  ctx.beginPath()
  ctx.arc(x + 18 + kmW + 12.5, y + h / 2, 1.8, 0, Math.PI * 2)
  ctx.fill()
  ctx.save()
  const sx = x + 18 + kmW + 25
  const s = 1 + 0.16 * Math.sin(Math.PI * c.pulse)
  ctx.translate(sx + cW / 2, y + h / 2)
  ctx.scale(s, s)
  ctx.font = `500 13px ${font}`
  ctx.fillStyle = sub
  ctx.textAlign = 'center'
  ctx.fillText(ctryStr, 0, 0.5)
  ctx.restore()
  ctx.restore()
}

function drawEndCard(ctx: CanvasRenderingContext2D, tl: Timeline, fs: FrameState, env: DrawEnv) {
  const e = fs.endCard
  if (!e) return
  const font = FONT_STACK[env.style.font]
  const glass = glassFor(env)
  const text = glass === 'dark' ? '#fff' : '#12151b'
  const sub = glass === 'dark' ? 'rgba(255,255,255,0.68)' : 'rgba(18,21,27,0.58)'
  const a = easeOutCubic(e.appear)
  const title = env.anim.endTitle.trim()
  const stats = [
    { v: Math.round(tl.totalKm).toLocaleString('en-US'), l: 'kilometers' },
    { v: String(tl.countryCount), l: tl.countryCount === 1 ? 'country' : 'countries' },
    { v: String(tl.stopCount), l: tl.stopCount === 1 ? 'place' : 'places' },
  ]
  const w = Math.min(env.W - 40, 430)
  const h = title ? 138 : 92
  const x = (env.W - w) / 2
  const y = Math.max(24, env.H * 0.07) + 18 * (1 - a)
  ctx.save()
  ctx.globalAlpha = a
  panel(ctx, env, x, y, w, h, 24, glass)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'
  let cy = y + 22
  if (title) {
    ctx.font = `800 32px ${font}`
    ctx.fillStyle = text
    ctx.fillText(title, env.W / 2, cy + 30, w - 32)
    cy += 46
  }
  const colW = (w - 24) / 3
  stats.forEach((s, i) => {
    const cx = x + 12 + colW * (i + 0.5)
    // Count-up while the card appears.
    const target = Number(s.v.replace(/,/g, ''))
    const shown = Math.round(target * easeOutCubic(clamp01(e.appear * 1.15))).toLocaleString('en-US')
    ctx.font = `800 25px ${font}`
    ctx.fillStyle = i === 0 ? env.style.lineColor : text
    if (glass === 'light' && i === 0 && luminance(env.style.lineColor) > 0.6) ctx.fillStyle = text
    ctx.fillText(shown, cx, cy + 32)
    ctx.font = `600 10.5px ${font}`
    ctx.fillStyle = sub
    ctx.fillText(s.l.toUpperCase(), cx, cy + 50)
  })
  ctx.restore()
}

function drawAttribution(ctx: CanvasRenderingContext2D, env: DrawEnv) {
  ctx.save()
  ctx.font = `500 8.5px ${FONT_STACK.Inter}`
  ctx.textAlign = 'right'
  ctx.textBaseline = 'bottom'
  ctx.fillStyle = env.darkMap ? 'rgba(255,255,255,0.55)' : 'rgba(0,0,0,0.45)'
  ctx.fillText(env.attribution, env.W - 8, env.H - 6)
  ctx.restore()
}

/** Draw all overlays for one frame. `ctx` must already be scaled to design units. */
export function drawOverlay(ctx: CanvasRenderingContext2D, tl: Timeline, fs: FrameState, env: DrawEnv) {
  if (glassFor(env) === 'dark') prepareFrost(env)
  else frostReady = false
  drawLines(ctx, tl, fs, env)
  drawPins(ctx, fs, env)
  drawLabels(ctx, fs, env)
  drawLegDistance(ctx, fs, env)
  drawPhotos(ctx, fs, env)
  drawVehicle(ctx, fs, env)
  drawCounter(ctx, fs, env)
  drawEndCard(ctx, tl, fs, env)
  drawAttribution(ctx, env)
}
