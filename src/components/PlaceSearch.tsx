import { useEffect, useRef, useState } from 'react'
import { searchPlaces, type PlaceResult } from '../lib/geocode'
import { IconPin, IconSearch, IconSpinner, IconX } from '../icons/ui'

export function PlaceSearch({ onPick }: { onPick: (p: PlaceResult) => void }) {
  const [q, setQ] = useState('')
  const [results, setResults] = useState<PlaceResult[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const boxRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (q.trim().length < 2) {
      setResults([])
      setLoading(false)
      setError(null)
      return
    }
    const ctrl = new AbortController()
    setLoading(true)
    const t = setTimeout(() => {
      searchPlaces(q, ctrl.signal)
        .then((r) => {
          setResults(r)
          setActive(0)
          setError(null)
        })
        .catch((e) => {
          if (e?.name !== 'AbortError') setError('Search is unavailable right now. Please try again.')
        })
        .finally(() => !ctrl.signal.aborted && setLoading(false))
    }, 220)
    return () => {
      clearTimeout(t)
      ctrl.abort()
    }
  }, [q])

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (!boxRef.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onDoc)
    return () => document.removeEventListener('mousedown', onDoc)
  }, [])

  const pick = (r: PlaceResult) => {
    onPick(r)
    setQ('')
    setResults([])
    setOpen(false)
  }

  const showList = open && q.trim().length >= 2

  return (
    <div ref={boxRef} className="relative">
      <div className="group flex items-center gap-2 rounded-xl border border-ink-700 bg-ink-850 px-3 transition focus-within:border-accent/70 focus-within:ring-4 focus-within:ring-accent/10">
        <IconSearch className="h-4 w-4 shrink-0 text-ink-400" />
        <input
          value={q}
          onChange={(e) => {
            setQ(e.target.value)
            setOpen(true)
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') {
              e.preventDefault()
              setActive((a) => Math.min(a + 1, results.length - 1))
            } else if (e.key === 'ArrowUp') {
              e.preventDefault()
              setActive((a) => Math.max(a - 1, 0))
            } else if (e.key === 'Enter' && results[active]) {
              e.preventDefault()
              pick(results[active])
            } else if (e.key === 'Escape') {
              setOpen(false)
            }
          }}
          placeholder="Add a place, e.g. Lisbon"
          className="h-10 w-full bg-transparent text-sm text-white placeholder:text-ink-400 focus:outline-none"
          aria-label="Search for a place"
        />
        {loading ? (
          <IconSpinner className="h-4 w-4 shrink-0 text-ink-400" />
        ) : q ? (
          <button onClick={() => setQ('')} className="text-ink-400 hover:text-white" aria-label="Clear search">
            <IconX className="h-4 w-4" />
          </button>
        ) : null}
      </div>

      {showList && (
        <div className="absolute inset-x-0 top-full z-30 mt-1.5 overflow-hidden rounded-xl border border-ink-700 bg-ink-850/95 shadow-2xl shadow-black/50 backdrop-blur">
          {error && <div className="px-3 py-3 text-sm text-red-300">{error}</div>}
          {!error && !loading && results.length === 0 && (
            <div className="px-3 py-3 text-sm text-ink-400">No places found.</div>
          )}
          {results.map((r, i) => (
            <button
              key={r.id + i}
              onMouseEnter={() => setActive(i)}
              onClick={() => pick(r)}
              className={`flex w-full items-start gap-2.5 px-3 py-2.5 text-left transition ${i === active ? 'bg-white/[0.06]' : ''}`}
            >
              <IconPin className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium text-white">{r.name}</span>
                {r.subtitle && <span className="block truncate text-xs text-ink-400">{r.subtitle}</span>}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
