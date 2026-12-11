import type { FontId } from '../types'
import type { Timeline } from './timeline'

// Flag SVGs from the `flag-icons` package (MIT), loaded lazily as URLs.
const flagUrls = import.meta.glob('/node_modules/flag-icons/flags/4x3/*.svg', { query: '?url', import: 'default' }) as Record<
  string,
  () => Promise<string>
>

const images = new Map<string, HTMLImageElement>()
const pending = new Map<string, Promise<HTMLImageElement | null>>()
const listeners = new Set<() => void>()

export const onAssetLoaded = (fn: () => void) => {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}

function loadImage(key: string, src: string | Promise<string>): Promise<HTMLImageElement | null> {
  if (images.has(key)) return Promise.resolve(images.get(key)!)
  if (pending.has(key)) return pending.get(key)!
  const p = Promise.resolve(src)
    .then(
      (url) =>
        new Promise<HTMLImageElement | null>((resolve) => {
          const img = new Image()
          img.decoding = 'async'
          img.onload = () => resolve(img)
          img.onerror = () => resolve(null)
          img.src = url
        }),
    )
    .then((img) => {
      if (img) {
        images.set(key, img)
        listeners.forEach((l) => l())
      }
      pending.delete(key)
      return img
    })
  pending.set(key, p)
  return p
}

export function getFlag(code?: string): HTMLImageElement | null {
  if (!code) return null
  const key = `flag:${code.toLowerCase()}`
  const img = images.get(key)
  if (img) return img
  const loader = flagUrls[`/node_modules/flag-icons/flags/4x3/${code.toLowerCase()}.svg`]
  if (loader) void loadImage(key, loader())
  return null
}

export function getPhoto(src: string): HTMLImageElement | null {
  const key = `photo:${src.length}:${src.slice(-64)}`
  const img = images.get(key)
  if (img) return img
  void loadImage(key, src)
  return null
}

export const FONT_STACK: Record<FontId, string> = {
  Inter: '"Inter", system-ui, sans-serif',
  Poppins: '"Poppins", system-ui, sans-serif',
  'Playfair Display': '"Playfair Display", Georgia, serif',
}

/** Make sure every image and font that the timeline needs is ready (used before export). */
export async function preloadAssets(tl: Timeline, font: FontId) {
  const jobs: Promise<unknown>[] = []
  for (const l of tl.labels) {
    getFlag(l.countryCode)
    const key = l.countryCode && `flag:${l.countryCode.toLowerCase()}`
    if (key && pending.has(key)) jobs.push(pending.get(key)!)
  }
  for (const p of tl.photos) {
    getPhoto(p.src)
    const key = `photo:${p.src.length}:${p.src.slice(-64)}`
    if (pending.has(key)) jobs.push(pending.get(key)!)
  }
  const fam = FONT_STACK[font].split(',')[0]
  for (const w of [400, 500, 600, 700, 800]) jobs.push(document.fonts.load(`${w} 20px ${fam}`).catch(() => null))
  await Promise.all(jobs)
}
