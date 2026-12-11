import type { TransportMode } from '../types'

/**
 * Original top-down vehicle glyphs, 24×24, pointing north (up).
 * Shared between the UI (SVG) and the map renderer (canvas Path2D),
 * so rotation = travel bearing.
 */
export const VEHICLE_PATHS: Record<TransportMode, { d: string; rule: 'evenodd' | 'nonzero' }> = {
  plane: {
    d: 'M12 1.6c.95 0 1.6.95 1.6 2.2v5.3l7.6 4.4c.3.17.5.5.5.85v1.1c0 .35-.34.6-.68.5L13.6 13.6v4.7l2.25 1.7c.16.12.25.3.25.5v.95c0 .3-.3.52-.6.43L12 20.9l-3.5.98c-.3.09-.6-.13-.6-.43v-.95c0-.2.09-.38.25-.5l2.25-1.7v-4.7L3.08 15.95c-.34.1-.68-.15-.68-.5v-1.1c0-.35.2-.68.5-.85l7.6-4.4V3.8c0-1.25.65-2.2 1.6-2.2z',
    rule: 'nonzero',
  },
  train: {
    d: 'M12 1.4c2.4 0 4.2 1.9 4.2 4.4v6.2c0 .55-.45 1-1 1H8.8c-.55 0-1-.45-1-1V5.8c0-2.5 1.8-4.4 4.2-4.4zM9.7 5.6l.3 1.3h4l.3-1.3c-.5-1.2-1.3-1.9-2.3-1.9s-1.8.7-2.3 1.9zM11.25 13h1.5v1.2h-1.5zM8.8 14.2h6.4c.55 0 1 .45 1 1v6.4c0 .55-.45 1-1 1H8.8c-.55 0-1-.45-1-1v-6.4c0-.55.45-1 1-1zm1.9 1.8v4.8h2.6V16z',
    rule: 'evenodd',
  },
  car: {
    d: 'M8.6 2.2h6.8c1.55 0 2.6 1.1 2.6 2.6v14.4c0 1.5-1.05 2.6-2.6 2.6H8.6C7.05 21.8 6 20.7 6 19.2V4.8c0-1.5 1.05-2.6 2.6-2.6zM8.3 8.4l.9 3h5.6l.9-3c-1.1-.55-2.3-.8-3.7-.8s-2.6.25-3.7.8zm.6 8.6l-.4 2.2c1.1.35 2.25.5 3.5.5s2.4-.15 3.5-.5l-.4-2.2z',
    rule: 'evenodd',
  },
  bus: {
    d: 'M7.8 1.3h8.4c.95 0 1.7.75 1.7 1.7v18c0 .95-.75 1.7-1.7 1.7H7.8c-.95 0-1.7-.75-1.7-1.7V3c0-.95.75-1.7 1.7-1.7zM7.7 3.2v2.6h8.6V3.2zm2.3 7.3v3.4h4v-3.4zm0 6v2h4v-2z',
    rule: 'evenodd',
  },
  boat: {
    d: 'M12 1.2c2.9 2.1 4.7 5.6 4.7 9.7v9.9c0 .95-.75 1.7-1.7 1.7H9c-.95 0-1.7-.75-1.7-1.7v-9.9c0-4.1 1.8-7.6 4.7-9.7zM9.7 11.4v5.4h4.6v-5.4z',
    rule: 'evenodd',
  },
  bike: {
    d: 'M11.1 1.4h1.8v6.2h-1.8zM5.6 7.4h12.8c.5 0 .9.4.9.9s-.4.9-.9.9H5.6c-.5 0-.9-.4-.9-.9s.4-.9.9-.9zM12 10.2c1.55 0 2.7 1.6 2.7 3.7s-1.15 3.7-2.7 3.7-2.7-1.6-2.7-3.7 1.15-3.7 2.7-3.7zM11.1 18.2h1.8v4.4h-1.8z',
    rule: 'nonzero',
  },
  walk: {
    d: 'M9 2.6c1.5 0 2.4 1.7 2.4 3.6S10.5 10 9 10 6.6 8.1 6.6 6.2 7.5 2.6 9 2.6zM9 11c1 0 1.7.8 1.7 1.8S10 14.8 9 14.8s-1.7-1-1.7-2 .7-1.8 1.7-1.8zM15 9.2c1.5 0 2.4 1.7 2.4 3.6S16.5 16.6 15 16.6s-2.4-1.9-2.4-3.8.9-3.6 2.4-3.6zm0 8.4c1 0 1.7.8 1.7 1.8s-.7 2-1.7 2-1.7-1-1.7-2 .7-1.8 1.7-1.8z',
    rule: 'nonzero',
  },
}

export function VehicleIcon({ mode, className, title }: { mode: TransportMode; className?: string; title?: string }) {
  const p = VEHICLE_PATHS[mode]
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden={title ? undefined : true} role={title ? 'img' : undefined}>
      {title && <title>{title}</title>}
      <path d={p.d} fill="currentColor" fillRule={p.rule} />
    </svg>
  )
}
